import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { emptyProfile, learn, pick, setAvoid, setDrink as withDrink, toPick, verdict } from '../engine/taste';
import type { Dish, DrinkKind, Feature, Menu, Pick, Rule, TasteProfile } from '../engine/types';
import type { Account } from '../services/auth';
import { config } from '../services/config';
import { defaultFlags, fetchFlags, type FeatureFlags } from '../services/features';
import type { Grant } from '../services/purchases';

export type Visit = {
  id: string;
  menuId: string;
  place: string;
  date: string;
  /** The three dishes MESA picked, in order. */
  picks: { dish: Dish; role: Pick['role'] }[];
  /** Which pick the person says they ordered. Defaults to N°1. */
  chosen: number;
  verdict?: 'right' | 'wrong';
  reason?: string;
  firstScan: boolean;
};

export type Plan = { sub: boolean; picksLeft: number };

export type Appearance = 'auto' | 'day' | 'night';

type Saved = {
  onboarded: boolean;
  /** 'auto' follows the phone. */
  appearance: Appearance;
  /** The last feature switches the server sent, kept so the app opens the same way offline. */
  features: FeatureFlags;
  /** True once this phone has entered a valid beta code. */
  beta: boolean;
  profile: TasteProfile;
  account: Account | null;
  person: { name: string; handle: string };
  plan: Plan;
  visits: Visit[];
  menus: Record<string, Menu>;
};

export type State = Saved & {
  hydrated: boolean;
  /** The visit currently on screen. Not saved. */
  session: { menu: Menu; picks: Pick[]; visitId: string | null } | null;
};

const KEY = 'mesa.v1';

const fresh = (): Saved => ({
  onboarded: false,
  appearance: 'auto',
  features: defaultFlags,
  beta: false,
  profile: emptyProfile(),
  account: null,
  person: { name: '', handle: '' },
  plan: { sub: false, picksLeft: config.freePicks },
  visits: [],
  menus: {},
});

let state: State = { ...fresh(), hydrated: false, session: null };
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
  if (!state.hydrated) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const { hydrated: _h, session: _s, ...saved } = state;
    AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {});
  }, 150);
}

export const getState = () => state;

export function useStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => selector(state),
    () => selector(state),
  );
}

export async function hydrate() {
  if (state.hydrated) return;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<Saved>;
      state = { ...state, ...fresh(), ...saved, profile: { ...emptyProfile(), ...saved.profile }, features: { ...defaultFlags, ...saved.features } };
    }
  } catch {
    // A corrupt save shouldn't lock anyone out: start fresh.
  }
  set({ hydrated: true });
  refreshFeatures();
}

/** Picks up switches flipped on the server. Safe to call often; does nothing in demo mode. */
export async function refreshFeatures() {
  const flags = await fetchFlags();
  if (flags) set({ features: { ...defaultFlags, ...flags } });
}

export function setBeta(beta: boolean) {
  set({ beta });
}

// ---------- taste ----------

export function recordSwipe(features: Feature[], liked: boolean, key?: string) {
  const profile = learn(state.profile, features, liked);
  set({ profile: key ? setAvoid(profile, key, !liked) : profile });
}

export function resetTaste() {
  set({ profile: { ...emptyProfile(), rules: state.profile.rules, note: state.profile.note, drinks: state.profile.drinks } });
}

export function setRules(rules: Rule[]) {
  set({ profile: { ...state.profile, rules } });
}

export function setNote(note: string) {
  set({ profile: { ...state.profile, note: note.trim() } });
}

export function finishOnboarding() {
  set({ onboarded: true });
}

// ---------- picks ----------

export const canPick = (plan: Plan = state.plan) => plan.sub || plan.picksLeft > 0;

/**
 * Turns a menu into this visit's picks and spends one pick.
 * Returns false when there are no picks left, so the caller can show the paywall.
 */
export function startVisit(menu: Menu): boolean {
  if (!canPick()) return false;
  const picks = pick(state.profile, menu);
  const menus = { ...state.menus, [menu.id]: menu };
  if (picks.length === 0) {
    // Nothing fits their rules. Show that, but don't charge a pick for it.
    set({ menus, session: { menu, picks, visitId: null } });
    return true;
  }
  const visit: Visit = {
    id: `visit-${Date.now()}`,
    menuId: menu.id,
    place: menu.place,
    date: new Date().toISOString(),
    picks: picks.map((p) => ({ dish: p.dish, role: p.role })),
    chosen: 0,
    firstScan: menu.firstScan === true && !state.menus[menu.id],
  };
  set({
    menus,
    visits: [visit, ...state.visits].slice(0, 200),
    plan: state.plan.sub ? state.plan : { ...state.plan, picksLeft: state.plan.picksLeft - 1 },
    session: { menu, picks, visitId: visit.id },
  });
  return true;
}

export function endVisit() {
  set({ session: null });
}

/** Opens an earlier visit's picks again. Costs nothing: they were already paid for. */
export function reopenVisit(visitId: string): boolean {
  const visit = state.visits.find((v) => v.id === visitId);
  const menu = visit ? state.menus[visit.menuId] : undefined;
  if (!visit || !menu) return false;
  set({ session: { menu, picks: visit.picks.map((p) => toPick(state.profile, menu, p.dish, p.role)), visitId } });
  return true;
}

export function setDrink(kind: DrinkKind, liked: boolean | null) {
  set({ profile: withDrink(state.profile, kind, liked) });
}

export function chooseDish(visitId: string, index: number) {
  set({ visits: state.visits.map((v) => (v.id === visitId ? { ...v, chosen: index } : v)) });
}

export function giveVerdict(visitId: string, right: boolean, reason?: string) {
  const visit = state.visits.find((v) => v.id === visitId);
  if (!visit) return;
  const dish = visit.picks[visit.chosen]?.dish ?? visit.picks[0]?.dish;
  set({
    profile: dish ? verdict(state.profile, dish, right, reason) : state.profile,
    visits: state.visits.map((v) => (v.id === visitId ? { ...v, verdict: right ? 'right' : 'wrong', reason } : v)),
  });
}

export function setAppearance(appearance: Appearance) {
  set({ appearance });
}

// ---------- account and plan ----------

export function setAccount(account: Account | null) {
  set({ account });
}

export function setPerson(name: string, handle: string) {
  const clean = handle.trim().replace(/^@+/, '').replace(/[^a-zA-Z0-9._]/g, '').toLowerCase();
  set({ person: { name: name.trim(), handle: clean } });
}

export function applyGrant(grant: Grant) {
  set({
    plan: grant.kind === 'sub' ? { ...state.plan, sub: true } : { ...state.plan, picksLeft: state.plan.picksLeft + grant.picks },
  });
}

/** Forgets taste, rules and history, but keeps the account and anything paid for. */
export function forgetTaste() {
  set({ profile: emptyProfile(), visits: [], menus: {}, session: null, onboarded: false });
}

/** After the account is deleted on the server: wipe this phone too. Free picks are not handed out again. */
export function wipeAfterDelete() {
  set({ ...fresh(), appearance: state.appearance, features: state.features, beta: state.beta, plan: { sub: false, picksLeft: Math.min(state.plan.picksLeft, config.freePicks) }, session: null });
}

// ---------- derived ----------

export function stats(visits: Visit[]) {
  const judged = visits.filter((v) => v.verdict);
  return {
    visited: new Set(visits.map((v) => v.menuId)).size,
    first: visits.filter((v) => v.firstScan).length,
    wildcards: visits.filter((v) => v.picks[v.chosen]?.role === 'wildcard').length,
    right: judged.filter((v) => v.verdict === 'right').length,
    judged: judged.length,
  };
}

/** One entry per place, most recent first, with what they had last time. */
export function knownPlaces(visits: Visit[], menus: Record<string, Menu>) {
  const seen = new Set<string>();
  const out: { menu: Menu; lastDish: string }[] = [];
  for (const v of visits) {
    if (seen.has(v.menuId)) continue;
    seen.add(v.menuId);
    const menu = menus[v.menuId];
    if (menu && menu.place) out.push({ menu, lastDish: (v.picks[v.chosen] ?? v.picks[0]).dish.name });
  }
  return out.slice(0, 3);
}
