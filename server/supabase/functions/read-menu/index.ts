// Lumesa menu reader. A Supabase Edge Function (Deno).
//
// Takes photos (up to 10) or a PDF of a menu and returns every dish described in Lumesa's fixed
// vocabulary. The app does the choosing on the phone; this function reads, and keeps the menu.
//
// Secrets to set (supabase secrets set NAME=value):
//   ANTHROPIC_API_KEY   your Anthropic key
//   ANTHROPIC_MODEL     the model to use, e.g. a current Haiku or Sonnet model id
//   ANTHROPIC_WORKSPACE_ID  optional; only for API keys that aren't scoped to a workspace
//   MESA_APP_KEY        any long random string; the app sends it as EXPO_PUBLIC_API_KEY
//   READER_THINKING     optional; "off" reads without thinking first: faster, and long menus are no
//                       longer cut off (see scripts/bench-read)
//   READER_EFFORT       optional; "low", "medium" or "high"

import { createClient } from "jsr:@supabase/supabase-js@2";
import { ip, overAny } from "../_shared/limit.ts";
import { cleanDishes, nameKey, parseAnswer } from "../_shared/menu.ts";
import { askReader, readerOptions, readMenu } from "../_shared/reader.ts";
export { parseAnswer };

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });


type PlaceHint = { id: string; name: string; address: string; lat: number; lng: number };

/** The real place a menu belongs to, as the app sends it (from Apple Maps). Anything odd is dropped. */
function placeHint(raw: unknown): PlaceHint | null {
  const p = raw as Record<string, unknown> | null;
  if (!p || typeof p.id !== "string" || p.id.length < 3 || p.id.length > 200) return null;
  if (typeof p.lat !== "number" || typeof p.lng !== "number" || Math.abs(p.lat) > 90 || Math.abs(p.lng) > 180) return null;
  return { id: p.id, name: typeof p.name === "string" ? p.name.trim().slice(0, 120) : "", address: typeof p.address === "string" ? p.address.slice(0, 200) : "", lat: p.lat, lng: p.lng };
}

const database = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

/**
 * Keeps every menu that's read, under its restaurant, so the data builds up and a place
 * only needs scanning once. Never stops the reading: if saving fails, the person still gets picks.
 * With a place from the app the menu is saved under that exact place; without, by name
 * (see migrations/0007_places.sql). Before that migration is run, it falls back to name only.
 */
async function saveMenu(place: string, dishes: unknown[], source: "scan" | "pdf", sharing: boolean, hint: PlaceHint | null) {
  const fallback = { id: crypto.randomUUID(), menuId: undefined as string | undefined, firstScan: true };
  const key = nameKey(place);
  if (!key && !hint) return fallback;
  try {
    const db = database();
    const { data, error: rpcError } = await db.rpc("save_menu", { p_name: place, p_key: key, p_dishes: dishes, p_source: source, p_sharing: sharing, p_place: hint });
    if (!rpcError && data?.id) return { id: data.id as string, menuId: data.menu_id as string, firstScan: data.first_scan === true };
    if (rpcError) console.error("save_menu failed, saving by name only", rpcError.message);
    if (!key) return fallback;
    const { data: found, error: findError } = await db.from("restaurants").select("id").eq("name_key", key).limit(1).maybeSingle();
    if (findError) throw findError;
    let id = found?.id as string | undefined;
    const firstScan = !id;
    if (!id) {
      const { data: made, error } = await db.from("restaurants").insert({ name: place, name_key: key }).select("id").single();
      if (error) throw error;
      id = made.id as string;
    }
    const { error: menuError } = await db.from("menus").insert({ restaurant_id: id, source, dishes, sharing });
    if (menuError) throw menuError;
    return { id, menuId: undefined, firstScan };
  } catch (e) {
    console.error("could not save the menu", e instanceof Error ? e.message : JSON.stringify(e));
    return fallback;
  }
}

/** A server-side switch in the `features` table: 'off', 'beta' or 'on'. No answer is 'off'. */
async function switchState(key: string): Promise<"off" | "beta" | "on"> {
  try {
    const { data } = await database().from("features").select("state").eq("key", key).maybeSingle();
    return data?.state === "on" || data?.state === "beta" ? data.state : "off";
  } catch {
    return "off";
  }
}

/**
 * Whether this menu is read fast (every page at the same time). The fastRead switch:
 *   off  = nobody: the whole menu in one question
 *   beta = Lumesa+ only: phones that send plus (subscribers and testers); everyone else in one question
 *   on   = everyone
 * The app's word for plus isn't checked: someone who fakes it only gets the fast read, which
 * costs about the same.
 */
async function readFast(plus: boolean) {
  const state = await switchState("fastRead");
  return state === "on" || (state === "beta" && plus);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const appKey = Deno.env.get("MESA_APP_KEY");
  if (appKey && req.headers.get("authorization") !== `Bearer ${appKey}`) return json({ error: "unauthorised" }, 401);

  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  const model = Deno.env.get("ANTHROPIC_MODEL");
  const workspace = Deno.env.get("ANTHROPIC_WORKSPACE_ID");
  if (!apiKey || !model) return json({ error: "server not configured" }, 500);

  let body: { images?: unknown; image?: unknown; pdf?: unknown; place?: unknown; plus?: unknown; link?: { menuId?: unknown; place?: unknown } };
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad request" }, 400);
  }
  const hint = placeHint(body.place);

  // Not a reading: the app found which real place a menu it just scanned belongs to.
  if (body.link) {
    const place = placeHint(body.link.place);
    if (!place || typeof body.link.menuId !== "string") return json({ error: "bad request" }, 400);
    const { data, error } = await database().rpc("link_menu", { p_menu: body.link.menuId, p_place: place });
    if (error) {
      console.error("link_menu failed", error.message);
      return json({ error: "not linked" }, 409);
    }
    return json({ id: data });
  }
  // Either one PDF, or photos: one per page, ten at most. The app shrinks photos to about 1,568 px first.
  const pdf = typeof body.pdf === "string" ? body.pdf : null;
  if (pdf && pdf.length > 9_500_000) return json({ error: "too big" }, 413);
  if (pdf && !pdf.startsWith("JVBER")) return json({ error: "not a pdf" }, 400);
  const images = pdf ? [] : Array.isArray(body.images) ? body.images : body.image ? [body.image] : [];
  const valid = pdf ? pdf.length > 1000 : images.length > 0 && images.length <= 10 && images.every((i) => typeof i === "string" && i.length > 1000 && i.length < 8_000_000);
  if (!valid) return json({ error: "bad image" }, 400);
  // A brake on cost: per caller, and for everyone together as a last line of defence.
  const who = ip(req);
  if (await overAny(database(), [[`read:${who}`, 40, 3600], [`read-day:${who}`, 150, 86400], ["read-all", 4000, 86400]])) {
    console.error("read-menu rate limit", who);
    return json({ error: "busy" }, 429);
  }
  // Fast reading (the fastRead switch) reads the pages of a long menu at the same time.
  const fast = await readFast(body.plus === true);
  const parsed = await readMenu(askReader(apiKey, model, workspace, undefined, readerOptions((n) => Deno.env.get(n))), pdf, images as string[], fast);
  if (!parsed) return json({ error: "reader failed" }, 502);
  if (!parsed.isMenu || !Array.isArray(parsed.dishes) || parsed.dishes.length === 0) return json({ error: "not a menu" }, 422);

  const dishes = cleanDishes(parsed.dishes);
  // A menu with no name printed on it takes the name of the place the person said they're at.
  const place = (typeof parsed.place === "string" ? parsed.place.trim() : "") || hint?.name || "";
  const saved = await saveMenu(place, dishes, pdf ? "pdf" : "scan", parsed.sharing === true, hint);
  return json({
    id: saved.id,
    menuId: saved.menuId,
    linked: !!hint && !!saved.menuId,
    place,
    firstScan: saved.firstScan,
    sharing: parsed.sharing === true,
    dishes,
  });
});
