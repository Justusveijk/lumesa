import AsyncStorage from '@react-native-async-storage/async-storage';
import { demoMode } from './config';
import { supabase } from './supabase';

/**
 * Personal invite links (server: migrations/0012_growth.sql). Everyone with an account has one code.
 * A friend who opens lumesa://invite?code=… (or types the code) and makes an account counts once,
 * and banks one free week of Lumesa+ for the person who invited them. The weeks are handed out
 * when the paywall turns on; until then they are only counted.
 */
export type MyInvite = { code: string; joined: number; banked: number };
export type ClaimResult = 'ok' | 'unknown' | 'self' | 'already' | 'too-late' | 'offline';

const PENDING = 'lumesa.invite';

export const inviteLink = (code: string) => `lumesa://invite?code=${code}`;

export async function myInvite(): Promise<MyInvite | null> {
  if (demoMode) return { code: 'DEMO42', joined: 0, banked: 0 };
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('my_invite');
  return error || !data ? null : (data as MyInvite);
}

/** Remembers a code from a link until the person has an account. */
export const keepInviteCode = (code: string) => AsyncStorage.setItem(PENDING, code.trim().toUpperCase()).catch(() => {});

export async function claimInvite(code: string): Promise<ClaimResult> {
  const tidy = code.trim().toUpperCase();
  if (!tidy) return 'unknown';
  if (demoMode) return 'ok';
  if (!supabase) return 'offline';
  const { data, error } = await supabase.rpc('claim_invite', { p_code: tidy });
  if (error) return 'offline';
  const result = data as ClaimResult;
  // Anything but a network problem is final: don't try the same code again.
  await AsyncStorage.removeItem(PENDING).catch(() => {});
  return result;
}

/** Claims a code kept from a link, once the person is signed in. Quiet: nothing is shown. */
export async function claimPendingInvite(): Promise<void> {
  const code = await AsyncStorage.getItem(PENDING).catch(() => null);
  if (code) await claimInvite(code);
}
