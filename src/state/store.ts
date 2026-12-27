import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { emptyProfile, learn, pick, pickCourses, platesOf, withMood, setAvoid, setDrink as withDrink, setWant as withWant, toPick, verdict } from '../engine/taste';
import { setDislike as withDislike } from '../engine/ingredients';
import { STYLE_NAMES } from '../engine/types';
import type { Dish, DrinkKind, DrinkStyle, Feature, Menu, Mood, Pick, Rule, TasteProfile } from '../engine/types';
import type { Account } from '../services/auth';
import { config, demoMode } from '../services/config';
import { defaultFlags, fetchFlags, withLaunched, type FeatureFlags } from '../services/features';
import type { Grant } from '../services/purchases';
import { count } from '../services/count';

export type Visit = {
  id: string;
  menuId: string;
  place: string;
  date: string;
  /** The three dishes Lumesa picked, in order. */
  picks: { dish: Dish; /** The other courses, when the pick was a combination. */ also?: Dish[]; role: Pick['role']; pairing?: { name: string; kind: DrinkKind; style?: DrinkStyle } }[];
  /** Which pick the person says they ordered. Defaults to N°1. */
  chosen: number;
  verdict?: 'right' | 'wrong';
  reason?: string;
  /** Whether they ordered the drink Lumesa suggested. Only asked when there was one. */
  tookDrink?: boolean;
  firstScan: boolean;
  /** They only looked at the menu, or didn't go in the end. Stays in past picks, but counts nowhere else. */
  looked?: boolean;
  /** The vibe they gave that night, if any. */
  mood?: Mood;
};

export type Plan = {
  sub: boolean;
  /** Picks that were bought. They never expire. */
  picksLeft: number;
  /** Free picks left in `freeMonth`. */
  freeLeft: number;
  /** The month the free picks belong to, as '2026-12'. */
  freeMonth: string;
};

const thisMonth = () => new Date().toISOString().slice(0, 7);

/** The plan as it stands today: a new month brings the free picks back. */
export function currentPlan(plan: Plan): Plan {
  if (plan.freeMonth === thisMonth() && typeof plan.freeLeft === 'number') return plan;
  return { ...plan, freeLeft: config.freePicksPerMonth, freeMonth: thisMonth() };
}

/** Free and bought picks together. */
export const picksAvailable = (plan: Plan) => {
  const p = currentPlan(plan);
  return p.freeLeft + p.picksLeft;
};

export type Appearance = 'auto' | 'day' | 'night';

type Saved = {
  onboarded: boolean;
  /** 'auto' follows the phone. */
  appearance: Appearance;
  /** May this person's picks be counted in the anonymous statistics restaurants see? On unless switched off. */
  shareStats: boolean;
  /** False once the person has switched Lumesa's notifications off in Settings. */
  notify: boolean;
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
  /** Cuisines whose deeper taste test is done. */
  palate: string[];
  /** Dishes and places saved for next time, newest first. */
  toTry: ToTry[];
  /** Where each known menu's restaurant is, when the phone was allowed to say. */
  spots: Record<string, Spot>;
  /** True once the person has said yes to pinning places on the map. */
  pinPlaces: boolean;
  /** First-open explanations already shown, by key ("friends", "map"…). */
  seen: string[];
};

export type ToTry = { id: string; name: string; place?: string; menuId?: string; addedAt: string; /** Set when it was picked from the place search or the map. */ address?: string; spot?: Spot };
export type Spot = { lat: number; lng: number };

export type State = Saved & {
  hydrated: boolean;
  /** The visit currently on screen. Not saved. */
  session: { menu: Menu; picks: Pick[]; visitId: string | null } | null;
  /** Tonight's vibe, from the reading screen. Not saved; shapes the next picks only. */
  tonight: Mood | null;
  /** "I'm here", tapped on the map: the next menu scanned belongs to this place. Not saved. */
  hereAt: { id?: string; name: string; address?: string; spot: Spot; at: number } | null;
};

const KEY = 'mesa.v1';

const fresh = (): Saved => ({
  onboarded: false,
  appearance: 'auto',
  shareStats: true,
  notify: true,
  features: withLaunched(defaultFlags),
  beta: false,
  profile: emptyProfile(),
  account: null,
  person: { name: '', handle: '' },
  plan: { sub: false, picksLeft: 0, freeLeft: config.freePicksPerMonth, freeMonth: thisMonth() },
  visits: [],
  menus: {},
  palate: [],
  toTry: [],
  spots: {},
  pinPlaces: false,
  seen: [],
});

let state: State = { ...fresh(), hydrated: false, session: null, tonight: null, hereAt: null };
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
  if (!state.hydrated) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const { hydrated: _h, session: _s, tonight: _t, hereAt: _here, ...saved } = state;
    AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {});
  }, 150);
}

export const getState = () => state;

/** Calls `listener` after every change. Returns a function that stops it. */
export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Takes over a taste profile from the server, keeping this phone's food rules, ticked ingredients and own words if the server has none. */
export function adoptProfile(remote: Partial<TasteProfile>, name: string, handle: string) {
  const profile = { ...state.profile, ...remote, rules: remote.rules && remote.rules.length > 0 ? remote.rules : state.profile.rules, dislikes: remote.dislikes && remote.dislikes.length > 0 ? remote.dislikes : state.profile.dislikes, wants: remote.wants && Object.keys(remote.wants).length > 0 ? remote.wants : state.profile.wants };
  set({ profile, person: { name: name || state.person.name, handle: handle || state.person.handle } });
}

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
      state = { ...state, ...fresh(), ...saved, profile: { ...emptyProfile(), ...saved.profile }, features: withLaunched(demoMode ? defaultFlags : { ...defaultFlags, ...saved.features }) };
      // The sample menu once got pinned wherever the phone was. It has no real place.
      if (state.spots?.['demo-cafe-linde']) {
        const { ['demo-cafe-linde']: _demo, ...spots } = state.spots;
        state.spots = spots;
      }
      const known = new Set<string>(STYLE_NAMES);
      state.profile.drinks = Object.fromEntries(Object.entries(state.profile.drinks ?? {}).filter(([k]) => known.has(k)));
      // Before monthly free picks, `picksLeft` held the free ones. Those don't become bought picks.
      const old = saved.plan as Partial<Plan> | undefined;
      state.plan = currentPlan({ sub: !!old?.sub, picksLeft: old?.freeMonth ? (old.picksLeft ?? 0) : 0, freeLeft: old?.freeLeft as number, freeMonth: old?.freeMonth ?? '' });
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
  if (flags) set({ features: withLaunched({ ...defaultFlags, ...flags }) });
}

export function setBeta(beta: boolean) {
  set({ beta });
}

// ---------- taste ----------

export function recordSwipe(features: Feature[], liked: boolean, key?: string) {
  const profile = learn(state.profile, features, liked);
  set({ profile: key ? setAvoid(profile, key, !liked) : profile });
}

/**
 * The taste test again: starts over with these answers. Only called once the whole test is done, so backing out
 * halfway never costs anyone what Lumesa already knew. What they told it themselves stays.
 */
export function redoTaste(answers: { features: Feature[]; liked: boolean; key: string }[]) {
  const { rules, note, drinks, dislikes, wants } = state.profile;
  let profile: TasteProfile = { ...emptyProfile(), rules, note, drinks, dislikes, wants };
  for (const a of answers) profile = setAvoid(learn(profile, a.features, a.liked), a.key, !a.liked);
  set({ profile });
}

/** "More of this", "less of this", or null for no opinion. */
export function setWant(feature: Feature, say: 1 | -1 | null) {
  set({ profile: withWant(state.profile, feature, say) });
}

export function setRules(rules: Rule[]) {
  set({ profile: { ...state.profile, rules } });
}

/** Tick or untick an ingredient as "not for me". */
export function setDislike(id: string, on: boolean) {
  set({ profile: withDislike(state.profile, id, on) });
}

/** Lets a dish someone once said "nope" to back into their picks. */
export function allowDish(key: string) {
  set({ profile: setAvoid(state.profile, key, false) });
}

export function setNote(note: string) {
  set({ profile: { ...state.profile, note: note.trim() } });
}

/** The notice about a changed privacy policy. New people start with the current one, so only earlier users see it. */
export const PRIVACY_NOTICE = `privacy-${config.privacyVersion}`;

export function finishOnboarding() {
  set({ onboarded: true, seen: state.seen.includes(PRIVACY_NOTICE) ? state.seen : [...state.seen, PRIVACY_NOTICE] });
}

// ---------- picks ----------

/** Subscribers, and phones with a beta code (testers), have no pick limit. */
export const hasPlus = (s: { plan: Plan; beta: boolean } = state) => s.plan.sub || s.beta;

/** Whether Lumesa+ is for sale on this phone. While it isn't, picks are unlimited and nothing mentions paying. */
export const paywallOn = (s: { features: FeatureFlags; beta: boolean } = state) => s.features.paywall === 'on' || (s.features.paywall === 'beta' && s.beta);

export const canPick = (plan: Plan = state.plan) => !paywallOn() || plan.sub || state.beta || picksAvailable(plan) > 0;

/** Uses a free pick first, then a bought one. Subscribers spend nothing. */
function spend(plan: Plan): Plan {
  const p = currentPlan(plan);
  if (p.sub || state.beta || !paywallOn()) return p;
  return p.freeLeft > 0 ? { ...p, freeLeft: p.freeLeft - 1 } : { ...p, picksLeft: Math.max(0, p.picksLeft - 1) };
}

const placeKey = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

/** The menu this phone already has for the same restaurant, matched by name. */
export function sameMenu(menus: Record<string, Menu>, menu: Menu): Menu | undefined {
  const key = placeKey(menu.place);
  if (!key) return undefined;
  return menus[menu.id] ?? Object.values(menus).find((m) => placeKey(m.place) === key);
}

/** What a visit remembers of its picks. */
const keep = (picks: Pick[]): Visit['picks'] =>
  picks.map((p) => ({
    dish: p.dish,
    also: p.also,
    role: p.role,
    pairing: p.pairing?.drinkKind ? { name: p.pairing.name, kind: p.pairing.drinkKind, style: p.pairing.drinkStyle } : undefined,
  }));

/** Picks for tonight: their taste, nudged by the vibe, for the courses they're having. */
const tonightsPicks = (menu: Menu) => pickCourses(withMood(state.profile, state.tonight), menu, state.tonight?.courses);

/**
 * Turns a menu into this visit's picks and spends one pick.
 * Returns false when there are no picks left, so the caller can show the paywall.
 */
export function startVisit(scanned: Menu): boolean {
  if (!canPick()) return false;
  // A new scan of a place this phone already knows keeps that place's id, so its history and pin carry over.
  const same = sameMenu(state.menus, scanned);
  const menu = same && same.id !== scanned.id ? { ...scanned, id: same.id, firstScan: false } : scanned;
  const picks = tonightsPicks(menu);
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
    picks: keep(picks),
    chosen: 0,
    firstScan: menu.firstScan === true && !state.menus[menu.id],
    mood: state.tonight ?? undefined,
  };
  set({
    menus,
    visits: [visit, ...state.visits].slice(0, 200),
    plan: spend(state.plan),
    session: { menu, picks, visitId: visit.id },
  });
  count('pick');
  return true;
}

export function endVisit() {
  set({ session: null, tonight: null });
}

export function setTonight(mood: Mood | null) {
  set({ tonight: mood });
}

/** The visits where they actually went, leaving out the ones where they were just looking. */
export const ateAt = (visits: Visit[]) => visits.filter((v) => !v.looked);

/** True when all they ever did with this place is look at its menu. Then it gets no lamp on the map. */
export const onlyLooked = (visits: Visit[], menuId: string) => {
  const here = visits.filter((v) => v.menuId === menuId);
  return here.length > 0 && here.every((v) => v.looked);
};

/** "Just looking" and "Didn't go": keeps the picks, but not as a place they ate at. */
export function setLooked(visitId: string, looked: boolean) {
  set({ visits: state.visits.map((v) => (v.id === visitId ? { ...v, looked } : v)) });
}

/** Earlier visits to the same place, newest first, not counting the one on screen. */
export function earlierVisits(visits: Visit[], menuId: string, currentId: string | null) {
  return ateAt(visits).filter((v) => v.menuId === menuId && v.id !== currentId);
}

/**
 * Picks again for the visit on screen, leaving out what they ordered here before.
 * Costs nothing. Returns false when nothing else fits.
 */
export function pickSomethingNew(): boolean {
  const session = state.session;
  if (!session || !session.visitId) return false;
  const before = new Set(earlierVisits(state.visits, session.menu.id, session.visitId).flatMap((v) => platesOf(v.picks[v.chosen] ?? v.picks[0]).map((d) => d.id)));
  const menu = { ...session.menu, dishes: session.menu.dishes.filter((d) => !before.has(d.id)) };
  const picks = tonightsPicks(menu);
  if (picks.length === 0) return false;
  set({
    session: { ...session, picks },
    visits: state.visits.map((v) =>
      v.id === session.visitId
        ? { ...v, chosen: 0, picks: keep(picks) }
        : v,
    ),
  });
  return true;
}

/** Opens an earlier visit's picks again. Costs nothing: they were already paid for. */
export function reopenVisit(visitId: string): boolean {
  const visit = state.visits.find((v) => v.id === visitId);
  const menu = visit ? state.menus[visit.menuId] : undefined;
  if (!visit || !menu) return false;
  set({ session: { menu, picks: visit.picks.map((p) => toPick(state.profile, menu, p.dish, p.role, p.also)), visitId } });
  return true;
}

export function setDrink(style: DrinkStyle, liked: boolean | null) {
  set({ profile: withDrink(state.profile, style, liked) });
}

export function chooseDish(visitId: string, index: number) {
  set({ visits: state.visits.map((v) => (v.id === visitId ? { ...v, chosen: index } : v)) });
}

export function giveVerdict(visitId: string, right: boolean, reason?: string, tookDrink?: boolean) {
  const visit = state.visits.find((v) => v.id === visitId);
  if (!visit) return;
  const chosen = visit.picks[visit.chosen] ?? visit.picks[0];
  let profile = chosen ? verdict(state.profile, chosen.dish, right, reason, chosen.also) : state.profile;
  // Ordering the drink is a yes to that kind. Skipping it says nothing: maybe they just weren't drinking.
  const style = chosen?.pairing?.style;
  if (tookDrink && style && profile.drinks?.[style] === undefined) profile = withDrink(profile, style, true);
  set({
    profile,
    visits: state.visits.map((v) => (v.id === visitId ? { ...v, verdict: right ? 'right' : 'wrong', reason, tookDrink } : v)),
  });
}

export function setAppearance(appearance: Appearance) {
  set({ appearance });
}

export function setNotify(notify: boolean) {
  set({ notify });
}

export function setShareStats(shareStats: boolean) {
  set({ shareStats });
}

// ---------- account and plan ----------

export function setAccount(account: Account | null) {
  set({ account });
}

export function setPerson(name: string, handle: string) {
  const clean = handle.trim().replace(/^@+/, '').replace(/[^a-zA-Z0-9._]/g, '').toLowerCase();
  set({ person: { name: name.trim(), handle: clean } });
}

/** The store's answer at start-up: a lapsed subscription turns Lumesa+ off again. */
export function setSubscribed(active: boolean) {
  if (state.plan.sub !== active) set({ plan: { ...state.plan, sub: active } });
}

export function applyGrant(grant: Grant) {
  set({
    plan: grant.kind === 'sub' ? { ...state.plan, sub: true } : { ...state.plan, picksLeft: state.plan.picksLeft + grant.picks },
  });
}

// ---------- Lumesa+ features that live on the phone ----------

export function markPalate(cuisine: string) {
  if (!state.palate.includes(cuisine)) set({ palate: [...state.palate, cuisine] });
}

const sameToTry = (a: { name: string; menuId?: string }, b: { name: string; menuId?: string }) => a.name === b.name && a.menuId === b.menuId;

/** Saves a dish or a place for next time, or takes it off the list if it is already there. */
export function toggleToTry(item: { name: string; place?: string; menuId?: string; address?: string; spot?: Spot }) {
  const name = item.name.trim();
  if (!name) return;
  const entry = { ...item, name };
  if (state.toTry.some((t) => sameToTry(t, entry))) set({ toTry: state.toTry.filter((t) => !sameToTry(t, entry)) });
  else set({ toTry: [{ ...entry, id: `try-${Date.now()}`, addedAt: new Date().toISOString() }, ...state.toTry].slice(0, 200) });
}

export function removeToTry(id: string) {
  set({ toTry: state.toTry.filter((t) => t.id !== id) });
}

export const isSaved = (toTry: ToTry[], name: string, menuId?: string) => toTry.some((t) => sameToTry(t, { name, menuId }));

export function setPinPlaces(on: boolean) {
  set({ pinPlaces: on });
}

export function setSpot(menuId: string, spot: Spot) {
  set({ spots: { ...state.spots, [menuId]: spot } });
}

export function removeSpot(menuId: string) {
  const { [menuId]: _gone, ...rest } = state.spots;
  set({ spots: rest });
}

/** Forgets taste, rules and history, but keeps the account and anything paid for. */
export function forgetTaste() {
  set({ profile: emptyProfile(), visits: [], menus: {}, palate: [], toTry: [], spots: {}, session: null, onboarded: false });
}

/** After the account is deleted on the server: wipe this phone too. This month's free picks are not handed out again. */
export function wipeAfterDelete() {
  set({ ...fresh(), appearance: state.appearance, features: state.features, beta: false, plan: { ...currentPlan(state.plan), sub: false }, session: null, tonight: null });
}

// ---------- derived ----------

export function stats(all: Visit[]) {
  const visits = ateAt(all);
  const judged = visits.filter((v) => v.verdict);
  return {
    visited: new Set(visits.map((v) => v.menuId)).size,
    first: visits.filter((v) => v.firstScan).length,
    wildcards: visits.filter((v) => v.picks[v.chosen]?.role === 'wildcard').length,
    right: judged.filter((v) => v.verdict === 'right').length,
    judged: judged.length,
    drinksAsked: visits.filter((v) => v.tookDrink !== undefined).length,
    drinksTaken: visits.filter((v) => v.tookDrink === true).length,
  };
}

/** One entry per place, most recent first, with what they had last time. */
export function knownPlaces(visits: Visit[], menus: Record<string, Menu>) {
  const seen = new Set<string>();
  const out: { menu: Menu; lastDish: string }[] = [];
  for (const v of ateAt(visits)) {
    if (seen.has(v.menuId)) continue;
    seen.add(v.menuId);
    const menu = menus[v.menuId];
    if (menu && menu.place) out.push({ menu, lastDish: (v.picks[v.chosen] ?? v.picks[0]).dish.name });
  }
  return out.slice(0, 3);
}

/** Dishes worth swiping for "where and what": the best few from each place this phone knows. */
export function whereDeck(profile: TasteProfile, menus: Record<string, Menu>, perPlace = 3) {
  const places = Object.values(menus).filter((m) => m.place);
  const ranked = places.map((menu) =>
    pick(profile, menu)
      .slice(0, perPlace)
      .map((p) => ({ menu, dish: p.dish, score: p.score })),
  );
  // Deal them out one place at a time, so the same restaurant doesn't come three in a row.
  const out: { menu: Menu; dish: Dish; score: number }[] = [];
  for (let i = 0; i < perPlace; i++) for (const list of ranked) if (list[i]) out.push(list[i]);
  return out;
}

/** The place with the most yeses, and the best-scoring dish they said yes to there. */
export function whereAnswer(liked: { menu: Menu; dish: Dish; score: number }[]) {
  if (liked.length === 0) return null;
  const byPlace = new Map<string, typeof liked>();
  for (const l of liked) byPlace.set(l.menu.id, [...(byPlace.get(l.menu.id) ?? []), l]);
  const total = (list: typeof liked) => list.reduce((t, l) => t + l.score, 0);
  const best = [...byPlace.values()].sort((a, b) => b.length - a.length || total(b) - total(a))[0];
  const top = [...best].sort((a, b) => b.score - a.score)[0];
  return { menu: top.menu, dish: top.dish };
}

/** The year so far, for Wrapped. Counts only this calendar year. */
export function wrapped(visits: Visit[], year = new Date().getFullYear()) {
  const mine = ateAt(visits).filter((v) => new Date(v.date).getFullYear() === year);
  const chosen = mine.map((v) => v.picks[v.chosen] ?? v.picks[0]).filter(Boolean);
  const count = <T extends string>(items: T[]) => {
    const tally = new Map<T, number>();
    for (const i of items) tally.set(i, (tally.get(i) ?? 0) + 1);
    return [...tally.entries()].sort((a, b) => b[1] - a[1]);
  };
  const places = count(mine.map((v) => v.place).filter(Boolean));
  const features = count(chosen.flatMap((p) => p.dish.features));
  const judged = mine.filter((v) => v.verdict);
  return {
    year,
    dinners: mine.length,
    places: places.length,
    favourite: places[0] && places[0][1] > 1 ? { place: places[0][0], times: places[0][1] } : null,
    topFeatures: features.slice(0, 3).map(([f]) => f),
    right: judged.filter((v) => v.verdict === 'right').length,
    judged: judged.length,
    wildcards: mine.filter((v) => (v.picks[v.chosen] ?? v.picks[0])?.role === 'wildcard').length,
    firstScans: mine.filter((v) => v.firstScan).length,
    drinksTaken: mine.filter((v) => v.tookDrink === true).length,
    best: judged.find((v) => v.verdict === 'right') ?? null,
  };
}

/** Marks a first-open explanation as read, so it shows once. */
export function markSeen(key: string) {
  if (!state.seen.includes(key)) set({ seen: [...state.seen, key] });
}

/** Remembers the place tapped on the map as where you are, for the next scan (up to an hour). */
export function setHereAt(place: { id?: string; name: string; address?: string; spot: Spot } | null) {
  set({ hereAt: place ? { ...place, at: Date.now() } : null });
}
export const hereNow = () => (state.hereAt && Date.now() - state.hereAt.at < 3600_000 ? state.hereAt : null);
