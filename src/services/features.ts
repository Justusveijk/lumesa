import { Platform } from 'react-native';
import { config, demoMode } from './config';

/**
 * Every feature that isn't part of version one sits behind a switch.
 *
 *   off  = everyone sees a "working on it" page
 *   beta = only phones with beta access see it, with a Beta badge
 *   on   = everyone sees it
 *
 * The defaults below are what the app ships with. Once the server is connected, the `features`
 * table overrides them, so a feature can be turned on or off without releasing a new version.
 */
export const FEATURES = ['map', 'friends', 'toTry', 'whereWhat', 'table', 'palate', 'wrapped', 'invite', 'paywall', 'nearby'] as const;
export type FeatureKey = (typeof FEATURES)[number];
export type FeatureState = 'off' | 'beta' | 'on';
export type FeatureFlags = Record<FeatureKey, FeatureState>;

export const defaultFlags: FeatureFlags = {
  // Built and working on the phone: in beta until launch, then part of Lumesa+.
  map: 'beta',
  toTry: 'beta',
  whereWhat: 'off',
  palate: 'off',
  wrapped: 'off',
  // Tables need accounts (server: migrations/0005_tables.sql).
  friends: 'beta',
  // These need accounts on the server.
  table: 'off',
  invite: 'off',
  // The pick limit and Lumesa+. Off = everyone picks freely and nothing is for sale;
  // beta = only testers see the Lumesa+ page; on = 2 free picks a month, then the paywall.
  paywall: 'off',
  // Menus Lumesa already has for places near you, some found online (server: functions/nearby).
  nearby: 'off',
};

/**
 * Part of the App Store version: always on for everyone, whatever the server or a saved state says,
 * so nobody (App Review included) meets a "coming soon" page or a Beta badge on these tabs.
 */
export const LAUNCHED: readonly FeatureKey[] = ['map', 'toTry', 'friends'];

/**
 * Always off on Android, whatever the server says. These show restaurants from Apple's place data, which
 * may only be shown on an Apple map (Apple Developer Program License Agreement, Attachment 6, 2.4), and
 * Android has Google's map. See also services/places.ts.
 */
const NOT_ON_ANDROID: readonly FeatureKey[] = ['map', 'nearby'];

/** Applies LAUNCHED (and what Android leaves out) on top of whatever flags came from the server, the phone or the defaults. */
export const withLaunched = (flags: FeatureFlags): FeatureFlags => {
  const out = { ...flags };
  for (const key of LAUNCHED) out[key] = 'on';
  if (Platform.OS === 'android') for (const key of NOT_ON_ANDROID) out[key] = 'off';
  return out;
};

const clean = (raw: unknown): Partial<FeatureFlags> => {
  const out: Partial<FeatureFlags> = {};
  const r = (raw ?? {}) as Record<string, unknown>;
  for (const key of FEATURES) {
    const v = r[key];
    if (v === 'off' || v === 'beta' || v === 'on') out[key] = v;
  }
  return out;
};

const headers = () => ({ 'Content-Type': 'application/json', ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}) });

/** Asks the server which features are switched on. Returns nothing in demo mode or when offline. */
export async function fetchFlags(): Promise<Partial<FeatureFlags> | null> {
  if (demoMode) return null;
  try {
    const res = await fetch(`${config.apiUrl}/features`, { headers: headers() });
    return res.ok ? clean(await res.json()) : null;
  } catch {
    return null;
  }
}

/**
 * Whether Settings shows the field to enter a code. Off in the App Store version of 1.0.0.
 * Phones that already joined keep their access, and still see how to leave.
 */
export const CODE_ENTRY = false as boolean;

/**
 * Checks a beta code. In demo mode the code is whatever EXPO_PUBLIC_BETA_CODE says (default "lamp"),
 * so you can try the beta view on your own phone.
 */
export async function redeemBetaCode(code: string): Promise<boolean> {
  const tidy = code.trim().toLowerCase();
  if (!tidy) return false;
  if (demoMode) return tidy === (process.env.EXPO_PUBLIC_BETA_CODE ?? 'lamp').toLowerCase();
  try {
    const res = await fetch(`${config.apiUrl}/features`, { method: 'POST', headers: headers(), body: JSON.stringify({ code: tidy }) });
    return res.ok && (await res.json())?.ok === true;
  } catch {
    return false;
  }
}

export const visible = (state: FeatureState, hasBeta: boolean) => state === 'on' || (state === 'beta' && hasBeta);
