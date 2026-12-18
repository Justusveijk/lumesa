import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { config, demoMode } from './config';
import { supabase } from './supabase';
import { outsideQuietHours } from '../engine/time';

/**
 * Notifications. Two kinds:
 *  - table news, sent by the server (someone sat down, a place or a day was put up);
 *  - "how was your pick?", set on this phone the day after a meal. No server involved.
 * Loaded on first use, so Expo Go and builds without the module still open.
 */
type Module = typeof import('expo-notifications');
function load(): Module | null {
  if (Constants.appOwnership === 'expo') return null;
  try {
    return require('expo-notifications') as Module;
  } catch {
    return null;
  }
}

let muted = false;
/** Settings switch. While muted nothing is registered or scheduled. */
export function muteNotifications(off: boolean) {
  muted = off;
}

/** Switching off: forget this phone on the server and drop reminders that were already set. */
export async function turnOffNotifications(): Promise<void> {
  muted = true;
  const N = load();
  await N?.cancelAllScheduledNotificationsAsync().catch(() => {});
  if (!saved && N && supabase && !demoMode) {
    try {
      if ((await N.getPermissionsAsync()).granted) {
        const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
        saved = (await N.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data ?? '';
      }
    } catch {
      // No token to forget.
    }
  }
  await forgetPushToken();
}

let ready = false;
/** Show a notification as a banner even while the app is open. Call once at start-up. */
export function setUpNotifications() {
  const N = load();
  if (!N || ready) return;
  ready = true;
  N.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

/** Asks once (the phone remembers the answer). True when notifications are allowed. */
export async function allowNotifications(): Promise<boolean> {
  const N = load();
  if (!N) return false;
  try {
    const now = await N.getPermissionsAsync();
    if (now.granted) return true;
    if (!now.canAskAgain) return false;
    return (await N.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

let saved = '';
/** Ties this phone to the signed-in account, so table news can reach it. Asks for permission if needed. */
export async function registerForTableNews(ask = true): Promise<void> {
  const N = load();
  if (!N || muted || demoMode || !supabase || Platform.OS === 'web') return;
  try {
    const allowed = ask ? await allowNotifications() : (await N.getPermissionsAsync()).granted;
    if (!allowed) return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    const { data: token } = await N.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    if (!token || token === saved) return;
    const { error } = await supabase.rpc('save_push_token', { p_token: token });
    if (!error) saved = token;
  } catch {
    // No token (simulator, no network): table news just won't arrive on this phone.
  }
}

/** Logging out: this phone stops getting that account's table news. */
export async function forgetPushToken(): Promise<void> {
  if (!saved || !supabase) return;
  const token = saved;
  saved = '';
  await supabase.rpc('remove_push_token', { p_token: token }).then(
    () => {},
    () => {},
  );
}

/** Tells the others at a table what just happened. The server writes the words. Never blocks or throws. */
export function tellTable(crewId: string, kind: 'joined' | 'place' | 'day', what = ''): void {
  if (demoMode || !supabase) return;
  supabase.auth
    .getSession()
    .then(({ data }) => {
      const token = data.session?.access_token;
      if (!token) return;
      return fetch(`${config.apiUrl}/notify`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ crewId, kind, what }),
      });
    })
    .catch(() => {});
}

const verdictId = (visitId: string) => `verdict-${visitId}`;

/**
 * The day after a meal: "How was the …?" Only if notifications are already allowed.
 * Never at night: a reminder that would land between 22:00 and 10:00 comes at 12:30 instead.
 */
export async function remindVerdict(visitId: string, title: string, body: string, hours = 20): Promise<void> {
  const N = load();
  if (!N || muted) return;
  try {
    if (!(await N.getPermissionsAsync()).granted) return;
    await N.cancelScheduledNotificationAsync(verdictId(visitId)).catch(() => {});
    await N.scheduleNotificationAsync({
      identifier: verdictId(visitId),
      content: { title, body, data: { open: 'you' } },
      trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: outsideQuietHours(new Date(Date.now() + hours * 3600_000)) },
    });
  } catch {
    // A missed reminder is fine.
  }
}

export function cancelVerdictReminder(visitId: string): void {
  const N = load();
  N?.cancelScheduledNotificationAsync(verdictId(visitId)).catch(() => {});
}

/** Runs `open` when a notification is tapped, with what it carried. Returns a function that stops listening. */
export function onNotificationTap(open: (data: { crewId?: string; open?: string }) => void): () => void {
  const N = load();
  if (!N) return () => {};
  const sub = N.addNotificationResponseReceivedListener((r) => open((r.notification.request.content.data ?? {}) as { crewId?: string; open?: string }));
  return () => sub.remove();
}
