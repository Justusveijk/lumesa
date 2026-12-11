// Lumesa nearby menus. A Supabase Edge Function (Deno).
//
// Two things, for the "Ready near you" list in the app:
//   POST {"near": {"lat", "lng"}}  -> {"menus": [...]}   restaurants around there whose menu Lumesa already has
//   POST {"menu": "<restaurant id>"} -> the menu itself, in the same shape read-menu answers with
//   POST {"have": [{"id", "name", "lat", "lng"}]} -> {"menus": [{"id", "restaurant", "borrowed"}]}
//        for places on the map: which have a menu. "borrowed" means it was read at another branch
//        with the same name, so the app says so.
//
// The first call also warms the area up. When nobody has been in that area before, it picks a
// handful of restaurants there (Apple Maps) and tries to find each one's menu online (Anthropic's
// web search). What it finds is saved like a scanned menu, marked 'web'. That work goes on after
// the answer is sent, so the app never waits for it; the menus are there the next time it asks.
//
// It only runs when the `nearby` row in the `features` table is 'beta' or 'on' (migrations/0011).
// Every search costs money, so there are two caps, both changeable with `supabase secrets set`:
//   WARM_PER_AREA        restaurants looked up per area per round (default 5, at most 8)
//   WARM_AREAS_PER_DAY   new areas per day, everyone together (default 10)
// Other secrets: the ones read-menu and places already use, and optionally
//   ANTHROPIC_SEARCH_TOOL  the web search tool version (default web_search_20250305)

import { createClient } from "jsr:@supabase/supabase-js@2";
import { ip, overAny } from "../_shared/limit.ts";
import { accessToken, forgetToken, mapsConfigured } from "../_shared/maps.ts";
import { DISH_RULES, nameKey } from "../_shared/menu.ts";
import { acceptable, cellOf, finalText, type Found } from "./lib.ts";

const env = (k: string) => Deno.env.get(k) ?? "";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// deno-lint-ignore no-explicit-any
type Db = any;
type Place = { id: string; name: string; address: string; lat: number; lng: number };

const num = (v: unknown, min: number, max: number): number | null => (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null);
const setting = (name: string, fallback: number, max: number) => {
  const n = Math.floor(Number(env(name)));
  return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : fallback;
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SEARCH_PROMPT = (p: Place) => `Find the current menu of one restaurant and describe it for an app that helps people choose a dish.

Restaurant: ${p.name}
Address: ${p.address}

Search the web for this restaurant's menu. Prefer the restaurant's own website. A menu on an ordering or booking site
counts only when it clearly belongs to this exact restaurant at this address. Reviews, blog posts and photos' captions
are not a menu. Never fill in dishes from memory or from what such a restaurant usually serves.

When you are done searching, answer with ONLY a JSON object, no other text, in exactly this shape:
{"isMenu": true, "url": "the page the dishes came from", "place": "the restaurant's name", "sharing": false,
 "dishes": [{"name": "...", "section": "...", "price": "...", "features": [...], "contains": [...], "mayContain": [...], "drinkKind": "...", "drinkStyle": "...", "note": "...", "about": "...", "recommended": false}]}

Rules:
- If you cannot find the actual menu, with dish names, for this exact restaurant, answer {"isMenu": false, "url": "", "place": "", "dishes": []}.
  A wrong or made-up menu is far worse than none.
${DISH_RULES}`;

/** Looks one restaurant's menu up online. Null when it isn't found, or anything goes wrong. */
async function findMenu(place: Place): Promise<Found | null> {
  try {
    const workspace = env("ANTHROPIC_WORKSPACE_ID");
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: AbortSignal.timeout(125_000),
      headers: {
        "x-api-key": env("ANTHROPIC_API_KEY"),
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
        ...(workspace ? { "anthropic-workspace-id": workspace } : {}),
      },
      body: JSON.stringify({
        model: env("ANTHROPIC_MODEL"),
        max_tokens: 16000,
        tools: [{ type: env("ANTHROPIC_SEARCH_TOOL") || "web_search_20250305", name: "web_search", max_uses: 3 }],
        messages: [{ role: "user", content: SEARCH_PROMPT(place) }],
      }),
    });
    if (!res.ok) {
      console.error("nearby: anthropic error", res.status, (await res.text()).slice(0, 300));
      return null;
    }
    const data = await res.json();
    if (data?.stop_reason !== "end_turn") console.error("nearby: search stopped early", data?.stop_reason, place.name);
    return acceptable(finalText(data?.content));
  } catch (e) {
    console.error("nearby: search failed", place.name, e instanceof Error ? e.message : String(e));
    return null;
  }
}

/** Places to eat in an area, from Apple Maps. */
async function placesIn(area: ReturnType<typeof cellOf>): Promise<Place[]> {
  const token = await accessToken();
  if (!token) return [];
  const params = new URLSearchParams({
    q: "restaurant", resultTypeFilter: "Poi", includePoiCategories: "Restaurant", lang: "en-GB",
    searchRegion: `${area.north},${area.east},${area.south},${area.west}`, searchRegionPriority: "required",
  });
  const res = await fetch(`https://maps-api.apple.com/v1/search?${params}`, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401) forgetToken();
  if (!res.ok) {
    console.error("nearby: apple maps search failed", res.status, (await res.text()).slice(0, 200));
    return [];
  }
  const data = await res.json();
  // deno-lint-ignore no-explicit-any
  return (Array.isArray(data.results) ? data.results : [])
    .filter((r: any) => typeof r?.id === "string" && typeof r?.name === "string" && typeof r?.coordinate?.latitude === "number" && typeof r?.coordinate?.longitude === "number")
    .map((r: any) => ({
      id: r.id,
      name: r.name.trim().slice(0, 120),
      address: Array.isArray(r.formattedAddressLines) ? r.formattedAddressLines.slice(0, 2).join(", ").slice(0, 200) : "",
      lat: r.coordinate.latitude,
      lng: r.coordinate.longitude,
    }));
}

/** Looks up a handful of menus in an area that was just claimed. Always marks the area done. */
async function warm(db: Db, area: ReturnType<typeof cellOf>) {
  let tried = 0, found = 0;
  try {
    const all = await placesIn(area);
    const { data: have } = await db.rpc("have_menus", { p_ids: all.map((p) => p.id) });
    const known = new Set<string>(Array.isArray(have) ? have : []);
    const todo = all.filter((p) => !known.has(p.id) && p.address).slice(0, setting("WARM_PER_AREA", 5, 8));
    tried = todo.length;
    // All at once: the function has about two minutes after its answer.
    const results = await Promise.all(todo.map((p) => findMenu(p)));
    for (let i = 0; i < todo.length; i++) {
      const menu = results[i];
      if (!menu) continue;
      const p = todo[i];
      const { data, error } = await db.rpc("save_menu", { p_name: p.name, p_key: nameKey(p.name), p_dishes: menu.dishes, p_source: "web", p_sharing: menu.sharing, p_place: p });
      if (error || !data?.menu_id) {
        console.error("nearby: could not save", p.name, error?.message);
        continue;
      }
      await db.from("menus").update({ source_url: menu.url }).eq("id", data.menu_id);
      found += 1;
    }
  } catch (e) {
    console.error("nearby: warming failed", area.cell, e instanceof Error ? e.message : String(e));
  } finally {
    await db.rpc("finish_area", { p_cell: area.cell, p_tried: tried, p_found: found });
    console.log("nearby: area done", area.cell, `${found}/${tried}`);
  }
}

/** Starts warming an area when it's new and today's budget allows. Never throws. */
async function maybeWarm(db: Db, lat: number, lng: number): Promise<boolean> {
  try {
    if (!mapsConfigured() || !env("ANTHROPIC_API_KEY") || !env("ANTHROPIC_MODEL")) return false;
    const perDay = setting("WARM_AREAS_PER_DAY", 10, 500);
    if (perDay === 0 || setting("WARM_PER_AREA", 5, 8) === 0) return false;
    const area = cellOf(lat, lng);
    const { data: mine, error } = await db.rpc("claim_area", { p_cell: area.cell, p_lat: area.south + 0.05, p_lng: area.west + 0.05 });
    if (error || mine !== true) return false;
    // The budget. Unlike the other brakes this one fails closed: no counter, no spending.
    const { data: today, error: countError } = await db.rpc("rate_hit", { p_key: "warm-all", p_seconds: 86400 });
    if (countError || typeof today !== "number" || today > perDay) {
      console.error("nearby: not warming", area.cell, countError?.message ?? `day budget of ${perDay} areas used`);
      // Give the area back, so it gets its turn on another day.
      await db.from("warm_areas").delete().eq("cell", area.cell).eq("state", "busy").eq("tried", 0);
      return false;
    }
    const work = warm(db, area);
    // deno-lint-ignore no-explicit-any
    const runtime = (globalThis as any).EdgeRuntime;
    if (runtime?.waitUntil) runtime.waitUntil(work);
    else work.catch(() => {});
    return true;
  } catch (e) {
    console.error("nearby: could not start warming", e instanceof Error ? e.message : String(e));
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const appKey = env("MESA_APP_KEY");
  if (appKey && req.headers.get("authorization") !== `Bearer ${appKey}`) return json({ error: "unauthorised" }, 401);

  let body: { near?: { lat?: unknown; lng?: unknown }; menu?: unknown; have?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad request" }, 400);
  }

  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  const { data: flag } = await db.from("features").select("state").eq("key", "nearby").maybeSingle();
  if (flag?.state !== "beta" && flag?.state !== "on") return json({ menus: [], off: true });

  const who = ip(req);
  if (typeof body.menu === "string") {
    if (!UUID.test(body.menu)) return json({ error: "bad request" }, 400);
    // Roomy for a person, tight for someone copying the lot.
    if (await overAny(db, [[`nearby-menu:${who}`, 40, 3600], [`nearby-menu-day:${who}`, 120, 86400]])) return json({ error: "busy" }, 429);
    const { data, error } = await db.rpc("menu_of", { p_restaurant: body.menu });
    if (error) return json({ error: "unavailable" }, 500);
    if (!data) return json({ error: "no menu" }, 404);
    return json(data);
  }

  if (Array.isArray(body.have)) {
    // Moving the map asks often, like the place search.
    if (await overAny(db, [[`nearby-have:${who}`, 600, 3600]])) return json({ error: "busy" }, 429);
    const places = (body.have as Record<string, unknown>[]).slice(0, 40).flatMap((p) => {
      const pLat = num(p?.lat, -90, 90), pLng = num(p?.lng, -180, 180);
      if (typeof p?.id !== "string" || typeof p?.name !== "string" || pLat === null || pLng === null) return [];
      return [{ id: p.id.slice(0, 80), key: nameKey(p.name.slice(0, 140)), lat: pLat, lng: pLng }];
    });
    if (places.length === 0) return json({ menus: [] });
    const { data, error } = await db.rpc("menus_for", { p_places: places });
    if (error) {
      console.error("nearby: menus_for failed", error.message);
      return json({ error: "unavailable" }, 500);
    }
    return json({ menus: Array.isArray(data) ? data : [] });
  }

  const lat = num(body.near?.lat, -90, 90), lng = num(body.near?.lng, -180, 180);
  if (lat === null || lng === null) return json({ error: "bad request" }, 400);
  if (await overAny(db, [[`nearby:${who}`, 60, 3600]])) return json({ error: "busy" }, 429);
  const { data, error } = await db.rpc("menus_near", { p_lat: lat, p_lng: lng, p_max: 12 });
  if (error) {
    console.error("nearby: menus_near failed", error.message);
    return json({ error: "unavailable" }, 500);
  }
  const warming = await maybeWarm(db, lat, lng);
  return json({ menus: Array.isArray(data) ? data : [], warming });
});
