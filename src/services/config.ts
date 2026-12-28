/**
 * Everything that changes between a demo on your phone and the real app.
 * Set these in a `.env` file (see docs/SETUP.md). With nothing set, Lumesa runs in demo mode:
 * a sample menu, pretend sign-in and pretend purchases, all stored on the phone only.
 */
// Each EXPO_PUBLIC_ value must be written out as process.env.EXPO_PUBLIC_…: only that exact form is
// baked into a real build. (Reading them through a variable worked in Expo Go but left the
// TestFlight build in demo mode: sample menu, no emails.)
export const config = {
  /** Base URL of the Lumesa server (the Supabase functions URL). Empty = demo mode. */
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? '',
  apiKey: process.env.EXPO_PUBLIC_API_KEY ?? '',
  /** The project's base URL, worked out from the functions URL. */
  supabaseUrl: (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/functions\/v1\/?$/, ''),
  /** The public 'anon' key from Supabase: Project Settings > API. Safe to ship in the app. */
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  termsUrl: process.env.EXPO_PUBLIC_TERMS_URL || 'https://numinalabs.app/lumesa/terms',
  privacyUrl: process.env.EXPO_PUBLIC_PRIVACY_URL || 'https://numinalabs.app/lumesa/privacy',
  /** The version of the privacy policy this app tells people about. Change it only when something important in the policy changes. */
  privacyVersion: '2026-12-26',
  contactEmail: process.env.EXPO_PUBLIC_CONTACT_EMAIL || 'justus@numinalabs.app',
  /** Goes with every shared pick. The `ct` part tells App Store Connect the download came from a share. */
  shareUrl: 'https://apps.apple.com/app/apple-store/id6842968394?pt=129286916&ct=share&mt=8',
  /** Free picks everyone gets each calendar month. Unused ones don't carry over. */
  freePicksPerMonth: 2,
  packPicks: 3,
  /** Days of Lumesa+ before the first charge. Must match the introductory offer set in the store. */
  trialDays: 7,
  /** Shown until the store returns real, localised prices. */
  prices: { year: '€39.99', yearPerMonth: '€3.33', month: '€5.99', pack: '€3.99', student: '€17.99', studentPerMonth: '€1.50' },
  /** Most people a table can hold once Friends ships. */
  maxTableSize: 12,
} as const;

export const demoMode = config.apiUrl === '';
