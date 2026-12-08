// Lumesa place finder. A Supabase Edge Function (Deno).
//
// Finds real restaurants through Apple's Maps Server API, for two things in the app:
//   - the map: the restaurants in the area on screen, so any of them can be tapped;
//   - To try: finding a place by name near you, so it's saved with its address and spot.
//
// Secrets to set (supabase secrets set NAME=value):
//   APPLE_TEAM_ID            your 10-character Apple team id (also used for Sign in with Apple)
//   APPLE_MAPS_KEY_ID        the key id of a key with "MapKit JS" switched on
//   APPLE_MAPS_PRIVATE_KEY   that key's .p8 file contents
//   MESA_APP_KEY             the same app key read-menu uses
// Without the three Apple values this answers 501 and the app quietly hides these features.
//
// Apple allows 25,000 calls a day per team. The app only asks when the map settles or typing pauses.

import { importPKCS8, SignJWT } from "npm:jose@5";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { ip, overAny } from "../_shared/limit.ts";

const env = (k: string) => Deno.env.get(k) ?? "";
const configured = () => !!(env("APPLE_TEAM_ID") && env("APPLE_MAPS_KEY_ID") && env("APPLE_MAPS_PRIVATE_KEY"));

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// Apple hands out a 30-minute access token in exchange for a JWT signed with the key. Kept between calls.
let access: { token: string; until: number } | null = null;
async function accessToken(): Promise<string | null> {
  if (access && access.until > Date.now() + 60_000) return access.token;
  const key = await importPKCS8(env("APPLE_MAPS_PRIVATE_KEY").replace(/\\n/g, "\n"), "ES256");
  const auth = await new SignJWT({ scope: "server_api" })
    .setProtectedHeader({ alg: "ES256", kid: env("APPLE_MAPS_KEY_ID"), typ: "JWT" })
    .setIssuer(env("APPLE_TEAM_ID"))
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(key);
  const res = await fetch("https://maps-api.apple.com/v1/token", { headers: { Authorization: `Bearer ${auth}` } });
  if (!res.ok) {
    console.error("apple maps token failed", res.status, (await res.text()).slice(0, 300));
    return null;
  }
  const data = await res.json();
  if (typeof data.accessToken !== "string") return null;
  access = { token: data.accessToken, until: Date.now() + (Number(data.expiresInSeconds) || 1800) * 1000 };
  return access.token;
}

const num = (v: unknown, min: number, max: number): number | null => (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null);
const FOOD = "Restaurant,Cafe,Bakery";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const appKey = env("MESA_APP_KEY");
  if (appKey && req.headers.get("authorization") !== `Bearer ${appKey}`) return json({ error: "unauthorised" }, 401);
  if (!configured()) return json({ error: "places not configured" }, 501);
  // Moving the map asks often, so the limit is roomy; it only stops scraping.
  try {
    const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
    if (await overAny(db, [[`places:${ip(req)}`, 900, 3600], ["places-all", 60000, 86400]])) return json({ error: "busy" }, 429);
  } catch {
    // No counter, no brake: the map keeps working.
  }

  let body: { q?: unknown; near?: { lat?: unknown; lng?: unknown }; region?: { north?: unknown; east?: unknown; south?: unknown; west?: unknown } };
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad request" }, 400);
  }

  const params = new URLSearchParams({ resultTypeFilter: "Poi", includePoiCategories: FOOD, lang: "en-GB" });
  const q = typeof body.q === "string" ? body.q.trim().slice(0, 80) : "";
  if (body.region) {
    // Everything to eat in the area on screen.
    const n = num(body.region.north, -90, 90), s = num(body.region.south, -90, 90), e = num(body.region.east, -180, 180), w = num(body.region.west, -180, 180);
    if (n === null || s === null || e === null || w === null || n <= s || n - s > 0.2) return json({ error: "bad region" }, 400);
    params.set("q", q || "restaurant");
    params.set("searchRegion", `${n},${e},${s},${w}`);
    params.set("searchRegionPriority", "required");
  } else {
    // A place by name, near the person.
    if (q.length < 2) return json({ places: [] });
    params.set("q", q);
    const lat = num(body.near?.lat, -90, 90), lng = num(body.near?.lng, -180, 180);
    if (lat !== null && lng !== null) params.set("searchLocation", `${lat},${lng}`);
  }

  const token = await accessToken();
  if (!token) return json({ error: "places unavailable" }, 502);
  const res = await fetch(`https://maps-api.apple.com/v1/search?${params}`, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401) access = null; // an expired token: the next call gets a fresh one
  if (!res.ok) {
    console.error("apple maps search failed", res.status, (await res.text()).slice(0, 300));
    return json({ error: "places unavailable" }, 502);
  }
  const data = await res.json();
  let results: any[] = Array.isArray(data.results) ? data.results : [];
  // Half-typed names ("le sma") often find nothing as a search: ask for completions instead.
  if (results.length === 0 && !body.region) {
    const auto = await fetch(`https://maps-api.apple.com/v1/searchAutocomplete?${params}`, { headers: { Authorization: `Bearer ${token}` } });
    if (auto.ok) {
      const found = await auto.json();
      results = (Array.isArray(found.results) ? found.results : [])
        .filter((r: any) => typeof r?.location?.latitude === "number" && Array.isArray(r.displayLines) && r.displayLines.length > 0)
        .map((r: any) => ({ name: r.displayLines[0], formattedAddressLines: r.displayLines.slice(1), coordinate: r.location }));
    } else console.error("apple maps autocomplete failed", auto.status, (await auto.text()).slice(0, 200));
  }
  const places = results
    .filter((r: any) => typeof r?.name === "string" && typeof r?.coordinate?.latitude === "number" && typeof r?.coordinate?.longitude === "number")
    .slice(0, 25)
    .map((r: any) => ({
      id: typeof r.id === "string" ? r.id : `${r.name}@${r.coordinate.latitude.toFixed(5)},${r.coordinate.longitude.toFixed(5)}`,
      name: r.name,
      // Street and town; the country line is dropped.
      address: Array.isArray(r.formattedAddressLines) ? r.formattedAddressLines.slice(0, 2).join(", ") : "",
      lat: r.coordinate.latitude,
      lng: r.coordinate.longitude,
    }));
  return json({ places });
});
