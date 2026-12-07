import { config, demoMode } from './config';
import type { Spot } from '../state/store';

/** A real restaurant, from Apple's place data (see server/supabase/functions/places). */
export type Place = { id: string; name: string; address: string; lat: number; lng: number };
export type Region = { north: number; east: number; south: number; west: number };

// 'off' once the server says places aren't set up (or there's no server): stop asking this session.
let state: 'unknown' | 'on' | 'off' = demoMode ? 'off' : 'unknown';
export const placesOff = () => state === 'off';

async function ask(body: object): Promise<Place[]> {
  if (state === 'off') return [];
  try {
    const res = await fetch(`${config.apiUrl}/places`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}) },
      body: JSON.stringify(body),
    });
    if (res.status === 501 || res.status === 404) {
      state = 'off';
      return [];
    }
    if (!res.ok) return [];
    state = 'on';
    const data = (await res.json()) as { places?: Place[] };
    return Array.isArray(data.places) ? data.places.filter((p) => p && typeof p.name === 'string' && typeof p.lat === 'number' && typeof p.lng === 'number') : [];
  } catch {
    return [];
  }
}

/** Restaurants by name, nearest first when the phone may say where it is. */
// Only a rough position leaves the phone (rounded to about a kilometre): enough to find places in your town.
const rough = (n: number) => Math.round(n * 100) / 100;
export const searchPlaces = (q: string, near: Spot | null) => ask({ q, ...(near ? { near: { lat: rough(near.lat), lng: rough(near.lng) } } : {}) });

/** Restaurants in the area the map is showing. */
export const placesIn = (region: Region) => ask({ region });

const key = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
const km = (a: Spot, b: Spot) => {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

/**
 * The real place a scanned menu belongs to, found by its name near the phone. Only a clear
 * match counts: the name fits, it's in your town, and it's either the only one or right nearby.
 * Returns null when unsure, so a menu is never filed under the wrong restaurant.
 */
export async function matchPlace(name: string, here: Spot | null): Promise<Place | null> {
  const want = key(name);
  if (!here || want.length < 3) return null;
  const fits = (p: Place) => {
    const got = key(p.name);
    return got === want || (Math.min(got.length, want.length) >= 5 && (got.includes(want) || want.includes(got)));
  };
  const near = (await searchPlaces(name, here))
    .filter(fits)
    .map((p) => ({ p, d: km(here, p) }))
    .filter(({ d }) => d <= 15)
    .sort((a, b) => a.d - b.d);
  if (near.length === 0) return null;
  return near.length === 1 || near[0].d <= 2 ? near[0].p : null;
}
