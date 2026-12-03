/**
 * Everything that changes between a demo on your phone and the real app.
 * Set these in a `.env` file (see docs/SETUP.md). With nothing set, MESA runs in demo mode:
 * a sample menu, pretend sign-in and pretend purchases, all stored on the phone only.
 */
const env = process.env;

export const config = {
  /** Base URL of the MESA server (the Supabase functions URL). Empty = demo mode. */
  apiUrl: env.EXPO_PUBLIC_API_URL ?? '',
  apiKey: env.EXPO_PUBLIC_API_KEY ?? '',
  termsUrl: env.EXPO_PUBLIC_TERMS_URL ?? '',
  privacyUrl: env.EXPO_PUBLIC_PRIVACY_URL ?? '',
  contactEmail: env.EXPO_PUBLIC_CONTACT_EMAIL ?? '',
  /** Free picks everyone gets each calendar month. Unused ones don't carry over. */
  freePicksPerMonth: 2,
  packPicks: 3,
  /** Days of MESA+ before the first charge. Must match the introductory offer set in the store. */
  trialDays: 7,
  /** Shown until the store returns real, localised prices. */
  prices: { year: '€34.99', yearPerMonth: '€2.92', month: '€4.99', pack: '€3.99', student: '€17.99', studentPerMonth: '€1.50' },
  /** Most people a table can hold once Friends ships. */
  maxTableSize: 12,
} as const;

export const demoMode = config.apiUrl === '';
