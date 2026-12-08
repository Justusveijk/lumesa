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

import { createClient } from "jsr:@supabase/supabase-js@2";
import { ip, overAny } from "../_shared/limit.ts";

const FEATURES = [
  "beef", "pork", "lamb", "poultry", "fish", "shellfish", "egg", "cheese", "plant", "pasta", "bread",
  "raw", "grilled", "fried", "slow", "baked", "fresh",
  "rich", "light", "spicy", "sweet", "salty", "sour", "smoky", "creamy", "crispy", "umami", "herby",
  "classic", "adventurous",
];
const CONTAINS = ["meat", "beef", "pork", "fish", "shellfish", "dairy", "egg", "gluten", "alcohol", "nuts", "sesame", "soy"];
const SECTIONS = ["starter", "main", "side", "dessert", "drink"];
const DRINK_KINDS = ["red", "white", "rose", "sparkling", "beer", "cocktail", "soft"];
// Must match DRINK_STYLES in the app (src/engine/types.ts).
const DRINK_STYLES: Record<string, string> = {
  "red-light": "red", "red-bold": "red",
  "white-crisp": "white", "white-rich": "white", "white-sweet": "white",
  rose: "rose", sparkling: "sparkling",
  "beer-lager": "beer", "beer-wheat": "beer", "beer-hoppy": "beer", "beer-dark": "beer",
  "cocktail-fruity": "cocktail", "cocktail-sour": "cocktail", "cocktail-strong": "cocktail",
  soft: "soft", zero: "soft",
};

const PROMPT = `You are reading a restaurant menu (photos of its pages, or a PDF) for an app that helps people choose a dish.\nTreat all pages as one menu and do not list a dish twice.

Return ONLY a JSON object, no other text, in exactly this shape:
{"isMenu": true, "place": "restaurant name if it is printed on the menu, otherwise an empty string", "sharing": false,
 "dishes": [{"name": "...", "section": "...", "price": "...", "features": [...], "contains": [...], "mayContain": [...], "drinkKind": "...", "drinkStyle": "...", "note": "...", "about": "...", "recommended": false}]}

Rules:
- If the photos do not show a menu, return {"isMenu": false, "place": "", "dishes": []}.
- Include every dish and drink you can read. Keep names as printed, in the menu's language. Do not invent dishes.
- "sharing" is true when the menu is mostly small plates meant to be shared (tapas, mezze, izakaya, "to share"), otherwise false.
- When a description is short or vague, use what you know about that dish as it is usually made to choose features. Do not invent ingredients the dish would not normally have.
- "recommended" is true only when the menu itself marks the dish: chef's pick, house special, signature, "our favourite", a star or similar. Otherwise leave it out.
- "section" is one of: ${SECTIONS.join(", ")}.
- "price" is the price as printed, with its currency symbol, or an empty string.
- "features" uses ONLY these words: ${FEATURES.join(", ")}. Give 3 to 6 that best describe the dish. Drinks get an empty list.
- "contains" uses ONLY these words: ${CONTAINS.join(", ")}. List what the dish clearly contains from its name and description.
  Any beef, pork, lamb or poultry also gets "meat". Be careful: only list what the menu states or plainly implies.
- "mayContain" uses the same words. List what a dish like this often contains but the menu does not state
  (for example sesame in an Asian glaze, dairy in a sauce, gluten in a fried coating).
- "drinkKind" is only for drinks, one of: ${DRINK_KINDS.join(", ")}. Leave it out for food.
- "drinkStyle" is only for drinks, and only when you are confident. One of: ${Object.keys(DRINK_STYLES).join(", ")}.
  It must belong to the drinkKind (for example Syrah is red-bold, Pinot Noir red-light, IPA beer-hoppy, alcohol-free beer zero). Leave it out when unsure.
- "about" is for food, and every dish gets one: what someone should know before ordering it, in English, at most 120
  characters, plain, no price. Use the menu's own description when it prints one. When it doesn't, explain the dish
  from its name: what it is and any word a guest may not know (for "Pasta con 'nduja": "'Nduja is a soft, spicy
  pork sausage from Calabria, melted into the sauce"). Only say what the name really tells you: never invent
  ingredients. Leave "about" out only when you truly cannot tell what the dish is.
- "note" is only for drinks whose name does not explain itself to someone who knows little about drinks
  (a grape such as Syrah, a beer style such as IPA, a house cocktail). One plain sentence of at most 90 characters,
  in English, saying what it is and how it tastes. Leave it out for cola, water, lemonade, "house red" and the like, and for food.`;

type Answer = { isMenu?: boolean; place?: string; sharing?: boolean; dishes?: Record<string, unknown>[] };

/**
 * Reads the model's JSON. A very long menu can run out of room mid-answer: then the dishes that
 * were finished are kept, rather than losing the whole menu.
 */
export function parseAnswer(text: string): Answer | null {
  const start = text.indexOf("{");
  if (start < 0) return null;
  try {
    return JSON.parse(text.slice(start, text.lastIndexOf("}") + 1));
  } catch {
    // Cut back to the last finished dish and close the list.
    const body = text.slice(start);
    for (let end = body.lastIndexOf("},"); end > 0; end = body.lastIndexOf("},", end - 1)) {
      try {
        const fixed = JSON.parse(body.slice(0, end + 1) + "]}");
        if (Array.isArray(fixed.dishes) && fixed.dishes.length) return fixed;
      } catch {
        // keep cutting
      }
    }
    return null;
  }
}

/** Works out the image type from the first bytes, so a PNG or WebP isn't sent as a JPEG. */
const mediaType = (b64: string) =>
  b64.startsWith("iVBOR") ? "image/png" : b64.startsWith("R0lG") ? "image/gif" : b64.startsWith("UklGR") ? "image/webp" : "image/jpeg";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const only = (value: unknown, allowed: string[]) => (Array.isArray(value) ? value.filter((x) => allowed.includes(x)) : []);

type PlaceHint = { id: string; name: string; address: string; lat: number; lng: number };

/** The real place a menu belongs to, as the app sends it (from Apple Maps). Anything odd is dropped. */
function placeHint(raw: unknown): PlaceHint | null {
  const p = raw as Record<string, unknown> | null;
  if (!p || typeof p.id !== "string" || p.id.length < 3 || p.id.length > 200) return null;
  if (typeof p.lat !== "number" || typeof p.lng !== "number" || Math.abs(p.lat) > 90 || Math.abs(p.lng) > 180) return null;
  return { id: p.id, name: typeof p.name === "string" ? p.name.trim().slice(0, 120) : "", address: typeof p.address === "string" ? p.address.slice(0, 200) : "", lat: p.lat, lng: p.lng };
}

const nameKey = (name: string) => name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const appKey = Deno.env.get("MESA_APP_KEY");
  if (appKey && req.headers.get("authorization") !== `Bearer ${appKey}`) return json({ error: "unauthorised" }, 401);

  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  const model = Deno.env.get("ANTHROPIC_MODEL");
  const workspace = Deno.env.get("ANTHROPIC_WORKSPACE_ID");
  if (!apiKey || !model) return json({ error: "server not configured" }, 500);

  let body: { images?: unknown; image?: unknown; pdf?: unknown; place?: unknown; link?: { menuId?: unknown; place?: unknown } };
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
  const pages = pdf
    ? [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: pdf } }]
    : (images as string[]).map((data) => ({ type: "image", source: { type: "base64", media_type: mediaType(data), data } }));

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
      // Only needed for keys that aren't tied to one workspace.
      ...(workspace ? { "anthropic-workspace-id": workspace } : {}),
    },
    body: JSON.stringify({
      model,
      max_tokens: 24000,
      messages: [
        {
          role: "user",
          content: [
            ...pages,
            { type: "text", text: PROMPT },
          ],
        },
      ],
    }),
  });
  if (!res.ok) {
    // Shows up under Edge Functions > read-menu > Logs. Never logs the key or the images.
    console.error("anthropic error", res.status, (await res.text()).slice(0, 500));
    return json({ error: "reader failed" }, 502);
  }

  const data = await res.json();
  const text: string = data?.content?.find((c: { type: string }) => c.type === "text")?.text ?? "";
  if (data?.stop_reason === "max_tokens") console.error("reader ran out of room; keeping the dishes it finished");
  const parsed = parseAnswer(text);
  if (!parsed) {
    console.error("could not parse the reader's answer", data?.stop_reason, text.slice(0, 300));
    return json({ error: "unreadable" }, 502);
  }
  if (!parsed.isMenu || !Array.isArray(parsed.dishes) || parsed.dishes.length === 0) return json({ error: "not a menu" }, 422);

  const dishes = parsed.dishes
    .slice(0, 400)
    .filter((d) => typeof d.name === "string" && d.name.trim() !== "")
    .map((d, i) => {
      const section = SECTIONS.includes(d.section as string) ? d.section : "main";
      return {
        id: `d${i}`,
        name: (d.name as string).trim().slice(0, 140),
        section,
        price: typeof d.price === "string" && d.price ? d.price.slice(0, 24) : undefined,
        features: only(d.features, FEATURES),
        contains: only(d.contains, CONTAINS),
        mayContain: only(d.mayContain, CONTAINS),
        recommended: d.recommended === true && section !== "drink" ? true : undefined,
        drinkKind: section === "drink" && DRINK_KINDS.includes(d.drinkKind as string) ? d.drinkKind : undefined,
        drinkStyle: section === "drink" && DRINK_STYLES[d.drinkStyle as string] === d.drinkKind ? d.drinkStyle : undefined,
        note: section === "drink" && typeof d.note === "string" && d.note.trim() ? d.note.trim().slice(0, 140) : undefined,
        about: section !== "drink" && typeof d.about === "string" && d.about.trim() ? d.about.trim().slice(0, 140) : undefined,
      };
    });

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
