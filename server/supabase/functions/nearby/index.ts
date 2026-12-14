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
//   ANTHROPIC_FETCH_TOOL   the web fetch tool version (default web_fetch_20250910)

import { createClient } from "jsr:@supabase/supabase-js@2";
import { ip, overAny } from "../_shared/limit.ts";
import { nameKey } from "../_shared/menu.ts";
import { env, maybeWarm, num, UUID } from "./warm.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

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
