import { adoptProfile, ateAt, getState, subscribe, type State, type Visit } from '../state/store';
import { supabase } from './supabase';

/**
 * Copies a signed-in person's taste and visits to the server, so they follow them to a new
 * phone and so the anonymised statistics can be built. Guests are never synced.
 * Runs quietly in the background; a failed sync just tries again on the next change.
 */
const WAIT = 2500;
const LOOKED = 'looked';
let timer: ReturnType<typeof setTimeout> | null = null;
let lastProfile = '';
const sentVisits = new Map<string, string>();
let pulledFor = '';

const signedIn = (s: State) => !!supabase && !!s.account && !s.account.id.startsWith('demo-');

function profileRow(s: State, userId: string) {
  const { weights, bias, signals, rules, note, avoid, drinks, dislikes, wants, swipes } = s.profile;
  return {
    user_id: userId,
    name: s.person.name || null,
    handle: s.person.handle || null,
    share_stats: s.shareStats !== false,
    taste: { weights, bias, signals, rules, note, avoid: avoid ?? [], drinks: drinks ?? {}, dislikes: dislikes ?? [], wants: wants ?? {}, swipes: swipes ?? {} },
    updated_at: new Date().toISOString(),
  };
}

function visitRow(v: Visit, userId: string) {
  return {
    user_id: userId,
    client_id: v.id,
    place: v.place || null,
    picks: v.picks.map((p) => ({ name: p.dish.name, also: p.also?.map((d) => d.name), role: p.role, features: p.dish.features, pairing: p.pairing?.name ?? null })),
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
  const changed = ateAt(now.visits)
    .map((v) => ({ v, key: JSON.stringify([v.chosen, v.verdict, v.reason, v.tookDrink, v.picks.length]) }))
    .filter(({ v, key: k }) => sentVisits.get(v.id) !== k)
    .slice(0, 50);
  // Just looking isn't a visit: it's never sent, and taken back when it was already there.
  const looked = now.visits.filter((v) => v.looked && sentVisits.get(v.id) !== LOOKED).map((v) => v.id).slice(0, 50);
  if (looked.length > 0) {
    const { error } = await supabase.from('visits').delete().eq('user_id', userId).in('client_id', looked);
    if (!error) looked.forEach((id) => sentVisits.set(id, LOOKED));
  }
  if (changed.length > 0) {
    const { error } = await supabase.from('visits').upsert(changed.map(({ v }) => visitRow(v, userId)), { onConflict: 'user_id,client_id' });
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
