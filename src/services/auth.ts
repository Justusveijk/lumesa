import { demoMode } from './config';

export type Provider = 'apple' | 'google' | 'email';
export type Account = { id: string; provider: Provider; name?: string; handle?: string };

export class NotConfigured extends Error {}

/**
 * The one place accounts are created and removed.
 * Screens only call these functions, so swapping in real sign-in changes nothing else.
 * See docs/SETUP.md for connecting Supabase Auth with Apple and Google.
 */
export interface AuthService {
  readonly available: boolean;
  signIn(provider: Provider): Promise<Account>;
  signOut(): Promise<void>;
  /** Must remove the account and its data on the server. Apple requires this in-app. */
  deleteAccount(account: Account): Promise<void>;
}

/** Pretend accounts that live on this phone only. For trying the flow before the server exists. */
const demoAuth: AuthService = {
  available: true,
  async signIn(provider) {
    return { id: `demo-${provider}-${Date.now()}`, provider };
  },
  async signOut() {},
  async deleteAccount() {},
};

/** Used when a server is set but sign-in hasn't been connected yet: fail clearly, never pretend. */
const notConnected: AuthService = {
  available: false,
  async signIn() {
    throw new NotConfigured();
  },
  async signOut() {},
  async deleteAccount() {
    throw new NotConfigured();
  },
};

export const auth: AuthService = demoMode ? demoAuth : notConnected;

export const providerName: Record<Provider, string> = { apple: 'Apple', google: 'Google', email: 'email' };
