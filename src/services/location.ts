import type { Spot } from '../state/store';

type LocationModule = typeof import('expo-location');

/** Loaded on first use, so a build without the module still opens. */
function load(): LocationModule | null {
  try {
    return require('expo-location') as LocationModule;
  } catch {
    return null;
  }
}

/** Asks for location while the app is open. 'blocked' means the phone won't ask again. */
export async function askLocation(): Promise<'granted' | 'denied' | 'blocked'> {
  const Location = load();
  if (!Location) return 'blocked';
  try {
    const res = await Location.requestForegroundPermissionsAsync();
    return res.granted ? 'granted' : res.canAskAgain ? 'denied' : 'blocked';
  } catch {
    return 'denied';
  }
}

/** True when the person said no and the phone won't ask again: only Settings can change it. */
export async function locationBlocked(): Promise<boolean> {
  const Location = load();
  if (!Location) return false;
  try {
    const p = await Location.getForegroundPermissionsAsync();
    return !p.granted && !p.canAskAgain;
  } catch {
    return false;
  }
}

/** Whether the phone may say where it is, without asking. */
export async function locationAllowed(): Promise<boolean> {
  const Location = load();
  if (!Location) return false;
  try {
    return (await Location.getForegroundPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Where the phone is now, or null when it can't or may not say. Never asks for permission itself. */
export async function currentSpot(): Promise<Spot | null> {
  const Location = load();
  if (!Location) return null;
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    if (!perm.granted) return null;
    const pos = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    return pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : null;
  } catch {
    return null;
  }
}

/** A link that opens the phone's maps app with directions. */
export const directionsUrl = (spot: Spot, name: string) =>
  `https://maps.apple.com/?daddr=${spot.lat},${spot.lng}&q=${encodeURIComponent(name)}`;

const distanceKm = (a: Spot, b: Spot) => {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

/**
 * Where a restaurant is, by looking its name up in the phone's own map search near you.
 * Only trusted when the match is in your town (within `radiusKm`). Returns null otherwise,
 * so a menu scanned at home never lands on your home.
 */
export async function locatePlace(name: string, radiusKm = 15): Promise<Spot | null> {
  const Location = load();
  if (!Location || !name.trim()) return null;
  try {
    const here = await currentSpot();
    if (!here) return null;
    const [address] = await Location.reverseGeocodeAsync({ latitude: here.lat, longitude: here.lng });
    const town = address?.city ?? address?.subregion ?? address?.region ?? '';
    const results = await Location.geocodeAsync(town ? `${name}, ${town}` : name);
    const near = results
      .map((r) => ({ lat: r.latitude, lng: r.longitude }))
      .map((s) => ({ s, d: distanceKm(here, s) }))
      .filter(({ d }) => d <= radiusKm)
      .sort((a, b) => a.d - b.d)[0];
    return near?.s ?? null;
  } catch {
    return null;
  }
}
