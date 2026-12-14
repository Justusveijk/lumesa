// Looking menus up online for an area (functions/nearby). Split out so it can be tested on its own.

import { accessToken, forgetToken, mapsConfigured } from "../_shared/maps.ts";
import { DISH_RULES, nameKey } from "../_shared/menu.ts";
import { acceptable, CELL, cellOf, finalText, type Found } from "./lib.ts";

export const env = (k: string) => Deno.env.get(k) ?? "";
// deno-lint-ignore no-explicit-any
export type Db = any;
export type Place = { id: string; name: string; address: string; lat: number; lng: number };

export const num = (v: unknown, min: number, max: number): number | null => (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null);
const setting = (name: string, fallback: number, max: number) => {
  const n = Math.floor(Number(env(name)));
  return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : fallback;
};
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SEARCH_PROMPT = (p: Place, today: string) => `Find the current menu of one restaurant and describe it for an app that helps people choose a dish.

Restaurant: ${p.name}
Address: ${p.address}
Today: ${today}

How to look:
- Search the web for this restaurant's own website. Then open its menu page with web_fetch: search results alone
  only show snippets, and a menu needs the full page. A menu that is a PDF can be opened the same way.
- Prefer the dinner or à la carte menu. Use a lunch or breakfast menu only when it is the only one you can find.
- Also look for the drinks list (wine, beer, cocktails, soft drinks). It is often a separate page or PDF: open it
  too when there is one, and add its drinks to the same list of dishes.
- A menu on an ordering or booking site counts only when it clearly belongs to this exact restaurant at this
  address. Reviews, blog posts and photo captions are not a menu. Never fill in dishes from memory or from what
  such a restaurant usually serves.
- Check that the menu is current. A page dated more than a year before today, or a seasonal menu for a season
  that is over (a summer menu in December), is not current.
- Keep your thinking short: the work is in searching and reading, and the answer must fit after it.

When you are done, answer with ONLY a JSON object, no other text, in exactly this shape:
{"isMenu": true, "url": "the page the dishes came from", "place": "the restaurant's name", "sharing": false,
 "meal": "dinner", "current": true,
 "dishes": [{"name": "...", "section": "...", "price": "...", "features": [...], "contains": [...], "mayContain": [...], "drinkKind": "...", "drinkStyle": "...", "note": "...", "about": "...", "recommended": false}]}

Rules:
- If you cannot find the actual menu, with dish names, for this exact restaurant, answer {"isMenu": false, "url": "", "place": "", "dishes": []}.
  A wrong or made-up menu is far worse than none.
- "meal" is which meal the food on it is for: "dinner", "lunch", "breakfast", "all-day" (one menu served all day)
  or "unknown".
- "current" is false when the menu is clearly out of date or out of season, as above. Otherwise true.
${DISH_RULES}`;

/** At most this many pages opened per restaurant, and this much text kept from each. */
const FETCHES = 3;
const FETCH_TOKENS = 12000;

export async function findMenu(place: Place): Promise<Found | null> {
  try {
    const workspace = env("ANTHROPIC_WORKSPACE_ID");
    const tools = [
      { type: env("ANTHROPIC_SEARCH_TOOL") || "web_search_20250305", name: "web_search", max_uses: 3 },
      // Opening the menu page itself: with search alone the model only saw snippets (first test: 2 of 5 found).
      { type: env("ANTHROPIC_FETCH_TOOL") || "web_fetch_20250910", name: "web_fetch", max_uses: FETCHES, max_content_tokens: FETCH_TOKENS },
    ];
    // deno-lint-ignore no-explicit-any
    const messages: any[] = [{ role: "user", content: SEARCH_PROMPT(place, new Date().toISOString().slice(0, 10)) }];
    // deno-lint-ignore no-explicit-any
    let data: any = null;
    // A long search can pause halfway ("pause_turn"); it goes on when its own answer is sent back.
    for (let round = 0; round < 3; round++) {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal: AbortSignal.timeout(125_000),
        headers: {
          "x-api-key": env("ANTHROPIC_API_KEY"),
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
          ...(workspace ? { "anthropic-workspace-id": workspace } : {}),
        },
        // Room for thinking and a long menu: in the second test two lookups ran out at 16,000.
        body: JSON.stringify({ model: env("ANTHROPIC_MODEL"), max_tokens: 32000, tools, messages }),
      });
      if (!res.ok) {
        console.error("nearby: anthropic error", res.status, (await res.text()).slice(0, 300));
        return null;
      }
      data = await res.json();
      if (data?.stop_reason !== "pause_turn") break;
      messages.push({ role: "assistant", content: data.content });
    }
    if (data?.stop_reason !== "end_turn") console.error("nearby: search stopped early", data?.stop_reason, place.name);
    const found = acceptable(finalText(data?.content));
    const drinks = found ? found.dishes.filter((d) => d.section === "drink").length : 0;
    console.log("nearby: looked up", place.name, found ? `${found.dishes.length - drinks} food, ${drinks} drinks, ${found.meal}` : "no menu", JSON.stringify(data?.usage ?? {}));
    return found;
  } catch (e) {
    console.error("nearby: search failed", place.name, e instanceof Error ? e.message : String(e));
    return null;
  }
}

/** Places to eat in an area, from Apple Maps. */
export async function placesIn(area: ReturnType<typeof cellOf>): Promise<Place[]> {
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
export async function warm(db: Db, area: ReturnType<typeof cellOf>, perArea = setting("WARM_PER_AREA", 5, 8)) {
  let tried = 0, found = 0;
  try {
    const all = await placesIn(area);
    const { data: have } = await db.rpc("have_menus", { p_ids: all.map((p) => p.id) });
    const known = new Set<string>(Array.isArray(have) ? have : []);
    // Nearest the middle of the area first, so a small area really gives its own neighbourhood.
    const midLat = (area.south + area.north) / 2, midLng = (area.west + area.east) / 2;
    const away = (p: Place) => (p.lat - midLat) ** 2 + ((p.lng - midLng) * Math.cos((midLat * Math.PI) / 180)) ** 2;
    const todo = all.filter((p) => !known.has(p.id) && p.address).sort((a, b) => away(a) - away(b)).slice(0, perArea);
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
      await db.from("menus").update({ source_url: menu.url, meal: menu.meal }).eq("id", data.menu_id);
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
export async function maybeWarm(db: Db, lat: number, lng: number): Promise<boolean> {
  try {
    if (!mapsConfigured() || !env("ANTHROPIC_API_KEY") || !env("ANTHROPIC_MODEL")) return false;
    const perDay = setting("WARM_AREAS_PER_DAY", 10, 500);
    if (perDay === 0 || setting("WARM_PER_AREA", 5, 8) === 0) return false;
    const area = cellOf(lat, lng);
    const { data: mine, error } = await db.rpc("claim_area", { p_cell: area.cell, p_lat: area.south + CELL / 2, p_lng: area.west + CELL / 2 });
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

