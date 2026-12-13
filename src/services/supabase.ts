import 'react-native-url-polyfill/auto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { config } from './config';
import { secureStorage } from './secureStorage';

/**
 * The Supabase client, for sign-in and for the person's own rows (profile, visits).
 * Only exists when both the server URL and the public (anon) key are set in `.env`.
 * The anon key is meant to ship in apps: row-level security decides what it can touch.
 * The session itself is kept in the keychain (services/secureStorage.ts).
 */
export const supabase: SupabaseClient | null =
  config.supabaseUrl && config.supabaseAnonKey
    ? createClient(config.supabaseUrl, config.supabaseAnonKey, {
        auth: { storage: secureStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
      })
    : null;
