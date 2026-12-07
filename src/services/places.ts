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
export const searchPlaces = (q: string, near: Spot | null) => ask({ q, ...(near ? { near } : {}) });

/** Restaurants in the area the map is showing. */
export const placesIn = (region: Region) => ask({ region });
