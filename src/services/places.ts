import { Platform } from 'react-native';
import { config, demoMode } from './config';
import type { Spot } from '../state/store';

/** A real restaurant, from Apple's place data (see server/supabase/functions/places). */
export type Place = { id: string; name: string; address: string; lat: number; lng: number };
export type Region = { north: number; east: number; south: number; west: number };

// 'off' once the server says places aren't set up (or there's no server): stop asking this session.
// Always off on Android: Apple's place data may only be shown with an Apple map.
let state: 'unknown' | 'on' | 'off' = demoMode || Platform.OS === 'android' ? 'off' : 'unknown';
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
 * Places with this name, nearest first. Asks twice: by name (Apple's own ranking, which favours a
 * chain's best-known branch) and by name inside the few kilometres around the person, so the
 * branch they are actually sitting in is found too.
 */
export async function findPlaces(name: string, here: Spot | null): Promise<Place[]> {
  const around = here
    ? ask({ q: name, region: { north: rough(here.lat) + 0.02, south: rough(here.lat) - 0.02, east: rough(here.lng) + 0.03, west: rough(here.lng) - 0.03 } })
    : Promise.resolve([] as Place[]);
  const [close, byName] = await Promise.all([around, searchPlaces(name, here)]);
  const seen = new Set<string>();
  const all = [...close, ...byName].filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)));
  return here ? all.sort((a, b) => km(here, a) - km(here, b)) : all;
}

/**
 * The place a scanned menu belongs to: one with the same name within walking distance of where
 * the phone is. A branch across town is not a match, so the menu then stays filed by name.
 */
export async function matchPlace(name: string, here: Spot | null): Promise<Place | null> {
  const want = key(name);
  if (!here || want.length < 3) return null;
  const fits = (p: Place) => {
    const got = key(p.name);
    return got === want || (Math.min(got.length, want.length) >= 5 && (got.includes(want) || want.includes(got)));
  };
  const nearest = (await findPlaces(name, here)).filter(fits)[0];
  return nearest && km(here, nearest) <= 2 ? nearest : null;
}
