import type { Menu } from '../engine/types';
import type { Spot } from '../state/store';
import type { Place } from './places';
import { config, demoMode } from './config';
import { cleanMenu, MenuError } from './menu';

/** A restaurant near you whose menu Lumesa already has (see server/supabase/functions/nearby). */
export type NearbyMenu = { id: string; name: string; address: string; spot: Spot; source: 'scan' | 'web' | 'owner'; readAt: string; meal?: Menu['meal'] };

const MEALS: NonNullable<Menu['meal']>[] = ['dinner', 'lunch', 'breakfast', 'all-day'];
const mealOf = (v: unknown): Menu['meal'] => (MEALS as unknown[]).includes(v) ? (v as Menu['meal']) : undefined;

const headers = () => ({ 'Content-Type': 'application/json', ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}) });
// Only a rough position leaves the phone (rounded to about a kilometre), as with the place search.
const rough = (n: number) => Math.round(n * 100) / 100;

let last: { key: string; at: number; menus: NearbyMenu[]; warming: boolean } | null = null;
const KEEP = 10 * 60 * 1000;

/**
 * Menus that are ready around a spot. Asking also lets the server get a handful of menus ready
 * in an area nobody has been in yet, so `warming` means: more are on their way, ask again later.
 * Quietly empty when the server is off, old or out of reach.
 */
export async function nearbyMenus(spot: Spot): Promise<{ menus: NearbyMenu[]; warming: boolean }> {
  if (demoMode) return { menus: [], warming: false };
  const near = { lat: rough(spot.lat), lng: rough(spot.lng) };
  const key = `${near.lat},${near.lng}`;
  // While menus are being looked up the answer changes, so that one is only kept for a minute.
  if (last && last.key === key && Date.now() - last.at < (last.warming ? 60 * 1000 : KEEP)) return last;
  try {
    const res = await fetch(`${config.apiUrl}/nearby`, { method: 'POST', headers: headers(), body: JSON.stringify({ near }) });
    if (!res.ok) return { menus: [], warming: false };
    const data = (await res.json()) as { menus?: unknown; warming?: unknown };
    const menus: NearbyMenu[] = [];
    for (const item of Array.isArray(data.menus) ? data.menus : []) {
      const m = (item ?? {}) as Record<string, unknown>;
      if (typeof m.id !== 'string' || typeof m.name !== 'string' || !m.name.trim() || typeof m.lat !== 'number' || typeof m.lng !== 'number') continue;
      menus.push({
        id: m.id,
        name: m.name.trim(),
        address: typeof m.address === 'string' ? m.address : '',
        spot: { lat: m.lat, lng: m.lng },
        source: m.source === 'web' || m.source === 'owner' ? m.source : 'scan',
        readAt: typeof m.readAt === 'string' ? m.readAt : new Date().toISOString(),
        meal: mealOf(m.meal),
      });
    }
    last = { key, at: Date.now(), menus, warming: data.warming === true };
    return last;
  } catch {
    return { menus: [], warming: false };
  }
}

/** Fetches one of those menus, with where the place is. */
export async function sharedMenu(id: string): Promise<{ menu: Menu; spot: Spot | null }> {
  let res: Response;
  try {
    res = await fetch(`${config.apiUrl}/nearby`, { method: 'POST', headers: headers(), body: JSON.stringify({ menu: id }) });
  } catch {
    throw new MenuError('offline');
  }
  if (!res.ok) throw new MenuError('unreadable');
  const raw = (await res.json()) as Record<string, unknown>;
  const menu = cleanMenu(raw);
  menu.source = raw.source === 'web' || raw.source === 'owner' ? raw.source : 'scan';
  if (menu.source === 'web') menu.meal = mealOf(raw.meal);
  if (typeof raw.readAt === 'string' && !Number.isNaN(Date.parse(raw.readAt))) menu.scannedAt = raw.readAt;
  // Someone else read it first, or it came from the web: never "you lit this first".
  menu.firstScan = false;
  return { menu, spot: typeof raw.lat === 'number' && typeof raw.lng === 'number' ? { lat: raw.lat, lng: raw.lng } : null };
}

/** A menu Lumesa has for a place on the map. `borrowed`: read at another branch with the same name. */
export type ReadyMenu = { restaurant: string; borrowed: boolean };

/** Which of these places have a menu ready, by place id. Quietly empty when the server can't say. */
export async function menusFor(places: Place[]): Promise<Record<string, ReadyMenu>> {
  if (demoMode || places.length === 0) return {};
  try {
    const have = places.slice(0, 40).map((p) => ({ id: p.id, name: p.name, lat: p.lat, lng: p.lng }));
    const res = await fetch(`${config.apiUrl}/nearby`, { method: 'POST', headers: headers(), body: JSON.stringify({ have }) });
    if (!res.ok) return {};
    const data = (await res.json()) as { menus?: unknown };
    const out: Record<string, ReadyMenu> = {};
    for (const item of Array.isArray(data.menus) ? data.menus : []) {
      const m = (item ?? {}) as Record<string, unknown>;
      if (typeof m.id === 'string' && typeof m.restaurant === 'string') out[m.id] = { restaurant: m.restaurant, borrowed: m.borrowed === true };
    }
    return out;
  } catch {
    return {};
  }
}
