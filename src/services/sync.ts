import { adoptProfile, getState, subscribe, type State, type Visit } from '../state/store';
import { supabase } from './supabase';

/**
 * Copies a signed-in person's taste and visits to the server, so they follow them to a new
 * phone and so the anonymised statistics can be built. Guests are never synced.
 * Runs quietly in the background; a failed sync just tries again on the next change.
 */
const WAIT = 2500;
let timer: ReturnType<typeof setTimeout> | null = null;
let lastProfile = '';
const sentVisits = new Map<string, string>();
let pulledFor = '';

const signedIn = (s: State) => !!supabase && !!s.account && !s.account.id.startsWith('demo-');

/**
 * Friends were here needs two extra things on the server (migrations/0016_friends_here.sql).
 * Until that migration has run the switch stays 'off', and sending the new columns would make
 * every sync fail, so they're only sent once the server knows the switch.
 */
const friendsHereReady = (s: State) => (s.features.friendsHere ?? 'off') !== 'off';

function profileRow(s: State, userId: string) {
  const { weights, bias, signals, rules, note, avoid, drinks } = s.profile;
  return {
    user_id: userId,
    name: s.person.name || null,
    handle: s.person.handle || null,
    share_stats: s.shareStats !== false,
    ...(friendsHereReady(s) ? { share_visits: s.shareVisits === true } : {}),
    taste: { weights, bias, signals, rules, note, avoid: avoid ?? [], drinks: drinks ?? {} },
    updated_at: new Date().toISOString(),
  };
}

function visitRow(v: Visit, userId: string, s: State) {
  // Which place it was at, so friends who scan the same place can see it (only if this person shares).
  const refs = friendsHereReady(s) ? { menu_ref: v.menuId || null, scan_ref: s.menus[v.menuId]?.scanId ?? null } : {};
  return {
    ...refs,
    user_id: userId,
    client_id: v.id,
    place: v.place || null,
    picks: v.picks.map((p) => ({ name: p.dish.name, role: p.role, features: p.dish.features, pairing: p.pairing?.name ?? null })),
    chosen: v.chosen,
    verdict: v.verdict ?? null,
    reason: v.reason ?? null,
    took_drink: v.tookDrink ?? null,
    mood: v.mood ?? null,
    created_at: v.date,
  };
}

/** The first time a person signs in on this phone: take whichever taste knows them better. */
async function pull(userId: string) {
  if (!supabase || pulledFor === userId) return;
  pulledFor = userId;
  const { data } = await supabase.from('profiles').select('name, handle, taste').eq('user_id', userId).maybeSingle();
  const remote = data?.taste as Partial<State['profile']> | undefined;
  const s = getState();
  if (remote && typeof remote.signals === 'number' && remote.signals > s.profile.signals) {
    adoptProfile(remote, data?.name ?? '', data?.handle ?? '');
  }
}

async function push() {
  const s = getState();
  if (!supabase || !signedIn(s) || !s.account) return;
  const userId = s.account.id;
  await pull(userId);
  const now = getState();
  const row = profileRow(now, userId);
  const key = JSON.stringify({ ...row, updated_at: '' });
  if (key !== lastProfile) {
    let { error } = await supabase.from('profiles').upsert(row);
    // Someone else has that handle: keep everything else, try again without it.
    if (error?.code === '23505') ({ error } = await supabase.from('profiles').upsert({ ...row, handle: null }));
    if (!error) lastProfile = key;
  }
  const changed = now.visits
    .map((v) => ({ v, key: JSON.stringify([v.chosen, v.verdict, v.reason, v.tookDrink, v.picks.length, friendsHereReady(now)]) }))
    .filter(({ v, key: k }) => sentVisits.get(v.id) !== k)
    .slice(0, 50);
  if (changed.length > 0) {
    const { error } = await supabase.from('visits').upsert(changed.map(({ v }) => visitRow(v, userId, now)), { onConflict: 'user_id,client_id' });
    if (!error) changed.forEach(({ v, key: k }) => sentVisits.set(v.id, k));
  }
}

export function startSync() {
  if (!supabase) return () => {};
  const schedule = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      push().catch(() => {});
    }, WAIT);
  };
  schedule();
  return subscribe(schedule);
}
