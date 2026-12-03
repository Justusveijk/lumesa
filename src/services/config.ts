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
  freePicks: 3,
  packPicks: 3,
  /** Shown until the store returns real, localised prices. */
  prices: { year: '€24.99', yearPerMonth: '€2.08', month: '€3.99', pack: '€3.99', student: '€14.99' },
  /** Most people a table can hold once Friends ships. */
  maxTableSize: 12,
} as const;

export const demoMode = config.apiUrl === '';
