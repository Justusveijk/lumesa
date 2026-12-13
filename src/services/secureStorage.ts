import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

/**
 * Where the sign-in session is kept: the iPhone's keychain, not plain app storage.
 * The keychain is meant for small values, so a long session is split into pieces of 1,800
 * characters. A session saved by an older version (in plain storage) is moved over the first
 * time it is read. If the keychain can't be used, plain storage is the fallback, so sign-in
 * never breaks because of this.
 */
const PIECE = 1800;
const options: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };
const safe = (key: string) => key.replace(/[^A-Za-z0-9._-]/g, '_');
const countKey = (key: string) => `${safe(key)}.n`;
const pieceKey = (key: string, i: number) => `${safe(key)}.${i}`;

async function readKeychain(key: string): Promise<string | null> {
  const n = Number(await SecureStore.getItemAsync(countKey(key), options));
  if (!Number.isInteger(n) || n <= 0) return null;
  const pieces = await Promise.all(Array.from({ length: n }, (_, i) => SecureStore.getItemAsync(pieceKey(key, i), options)));
  return pieces.some((p) => p === null) ? null : pieces.join('');
}

async function removeKeychain(key: string): Promise<void> {
  const n = Number(await SecureStore.getItemAsync(countKey(key), options).catch(() => null));
  await SecureStore.deleteItemAsync(countKey(key), options).catch(() => {});
  if (Number.isInteger(n) && n > 0) {
    await Promise.all(Array.from({ length: n }, (_, i) => SecureStore.deleteItemAsync(pieceKey(key, i), options).catch(() => {})));
  }
}

async function writeKeychain(key: string, value: string): Promise<void> {
  await removeKeychain(key);
  const pieces = value.match(new RegExp(`[\\s\\S]{1,${PIECE}}`, 'g')) ?? [''];
  await Promise.all(pieces.map((p, i) => SecureStore.setItemAsync(pieceKey(key, i), p, options)));
  // The count goes last, so a half-written session is never read as whole.
  await SecureStore.setItemAsync(countKey(key), String(pieces.length), options);
}

export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      const kept = await readKeychain(key);
      if (kept !== null) return kept;
      const old = await AsyncStorage.getItem(key);
      if (old !== null) {
        await writeKeychain(key, old);
        await AsyncStorage.removeItem(key);
      }
      return old;
    } catch {
      return AsyncStorage.getItem(key);
    }
  },
  async setItem(key: string, value: string): Promise<void> {
    try {
      await writeKeychain(key, value);
      await AsyncStorage.removeItem(key).catch(() => {});
    } catch {
      await AsyncStorage.setItem(key, value);
    }
  },
  async removeItem(key: string): Promise<void> {
    await removeKeychain(key).catch(() => {});
    await AsyncStorage.removeItem(key).catch(() => {});
  },
};
