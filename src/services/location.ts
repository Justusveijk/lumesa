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
