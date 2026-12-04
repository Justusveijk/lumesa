import * as AppleAuthentication from 'expo-apple-authentication';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { config, demoMode } from './config';
import { supabase } from './supabase';

export type Provider = 'apple' | 'google' | 'email';
export type Account = { id: string; provider: Provider; email?: string; name?: string; handle?: string };

export class NotConfigured extends Error {}
export class BadCode extends Error {}

/**
 * The one place accounts are created and removed.
 * Screens only call these functions, so swapping in real sign-in changes nothing else.
 *
 * Email works today with Supabase (a 6-digit code, no password). Apple and Google need a
 * development build and are connected later: see docs/SETUP.md.
 */
export interface AuthService {
  /** Whether each way of signing in works in this build. */
  readonly can: Record<Provider, boolean>;
  signIn(provider: 'apple' | 'google'): Promise<Account>;
  /** Emails a one-time code. */
  sendEmailCode(email: string): Promise<void>;
  /** Checks the code and signs in. Throws BadCode when it's wrong or expired. */
  verifyEmailCode(email: string, code: string): Promise<Account>;
  signOut(): Promise<void>;
  /** Must remove the account and its data on the server. Apple requires this in-app. */
  deleteAccount(account: Account): Promise<void>;
}

/** Pretend accounts that live on this phone only. Any 6 digits work as the code. */
const demoAuth: AuthService = {
  can: { apple: true, google: true, email: true },
  async signIn(provider) {
    return { id: `demo-${provider}-${Date.now()}`, provider };
  },
  async sendEmailCode() {},
  async verifyEmailCode(email, code) {
    if (!/^\d{6}$/.test(code)) throw new BadCode();
    return { id: `demo-email-${Date.now()}`, provider: 'email', email };
  },
  async signOut() {},
  async deleteAccount() {},
};

/**
 * Sign in with Apple only works in a real build of the app: in Expo Go the sign-in is issued to
 * Expo Go itself, which Supabase won't accept. Set EXPO_PUBLIC_APPLE_SIGN_IN=on once the Apple
 * provider is switched on in Supabase (see docs/SETUP.md).
 */
const appleReady = Platform.OS === 'ios' && Constants.appOwnership !== 'expo' && process.env.EXPO_PUBLIC_APPLE_SIGN_IN === 'on';

/** Real accounts through Supabase Auth. */
const supabaseAuth = (client: NonNullable<typeof supabase>): AuthService => ({
  can: { apple: appleReady, google: false, email: true },
  async signIn(provider) {
    if (provider !== 'apple' || !appleReady) throw new NotConfigured();
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
    });
    if (!credential.identityToken) throw new Error('no identity token');
    const { data, error } = await client.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken });
    if (error || !data.user) throw error ?? new Error('apple sign-in failed');
    // Apple shares the name only the very first time someone signs in.
    const name = credential.fullName?.givenName ?? undefined;
    return { id: data.user.id, provider: 'apple', email: data.user.email ?? undefined, name };
  },
  async sendEmailCode(email) {
    const { error } = await client.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: true } });
    if (error) throw error;
  },
  async verifyEmailCode(email, code) {
    const { data, error } = await client.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' });
    if (error || !data.user) throw new BadCode();
    return { id: data.user.id, provider: 'email', email: data.user.email ?? email };
  },
  async signOut() {
    await client.auth.signOut();
  },
  async deleteAccount() {
    const { data } = await client.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new NotConfigured();
    const res = await fetch(`${config.apiUrl}/delete-account`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error(`delete failed ${res.status}`);
    await client.auth.signOut();
  },
});

/** Used when a server is set but sign-in isn't: fail clearly, never pretend. */
const notConnected: AuthService = {
  can: { apple: false, google: false, email: false },
  async signIn() {
    throw new NotConfigured();
  },
  async sendEmailCode() {
    throw new NotConfigured();
  },
  async verifyEmailCode() {
    throw new NotConfigured();
  },
  async signOut() {},
  async deleteAccount() {
    throw new NotConfigured();
  },
};

export const auth: AuthService = demoMode ? demoAuth : supabase ? supabaseAuth(supabase) : notConnected;

export const providerName: Record<Provider, string> = { apple: 'Apple', google: 'Google', email: 'email' };
