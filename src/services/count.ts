import AsyncStorage from '@react-native-async-storage/async-storage';
import { config, demoMode } from './config';

/**
 * Counts opens and picks for the morning numbers, guests included, without knowing who anyone is.
 * A random id is made once per install and kept on the phone; it isn't tied to an account, a name
 * or the phone itself (server: functions/count). Fire and forget: a lost count is fine.
 */
const KEY = 'lumesa.install';
let install: Promise<string> | null = null;

const randomId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

function installId(): Promise<string> {
  install ??= AsyncStorage.getItem(KEY)
    .then(async (found) => {
      if (found) return found;
      const made = randomId();
      await AsyncStorage.setItem(KEY, made).catch(() => {});
      return made;
    })
    .catch(() => randomId());
  return install;
}

export function count(kind: 'open' | 'pick'): void {
  if (demoMode) return;
  installId()
    .then((id) =>
      fetch(`${config.apiUrl}/count`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}) },
        body: JSON.stringify({ install: id, kind }),
      }),
    )
    .catch(() => {});
}
