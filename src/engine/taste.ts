import { dislikedIn, swipedOut } from './ingredients';
import { FEATURES, COURSES, DRINK_STYLES, STYLE_NAMES, type Contains, type Course, type Mood, type Dish, type DrinkKind, type DrinkStyle, type Feature, type Menu, type Pick, type Rule, type TasteProfile, type Weights } from './types';

export const emptyProfile = (): TasteProfile => ({ weights: {}, bias: 0, signals: 0, rules: [], note: '' });

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

/** Each feature contributes equally, scaled so long feature lists don't dominate. */
function activation(weights: Weights, bias: number, features: Feature[]): number {
  if (features.length === 0) return bias;
  const sum = features.reduce((t, f) => t + (weights[f] ?? 0), 0);
  return bias + sum / Math.sqrt(features.length);
}

/**
 * How much "more of this" or "less of this" counts, next to what Lumesa learned by itself. Five times a quick
 * yes or no, so what someone says they love decides, and a strong craving tonight can still go against it.
 */
export const WANT = 1.2;
/** How much a quick yes or no about one flavour counts. */
export const SWIPE = 0.25;

/** What Lumesa learned from meals, plus the quick answers. Something they set themselves replaces the quick answer. */
function noticed(profile: TasteProfile): Weights {
  const weights: Weights = { ...profile.weights };
  for (const [f, say] of Object.entries(profile.swipes ?? {}) as [Feature, 1 | 0 | -1][]) {
    if (say !== 0 && profile.wants?.[f] === undefined) weights[f] = (weights[f] ?? 0) + SWIPE * say;
  }
  return weights;
}

/** What Lumesa goes by: what it noticed, plus what the person said themselves. */
export function tuned(profile: TasteProfile): Weights {
  const weights = noticed(profile);
  for (const [f, say] of Object.entries(profile.wants ?? {}) as [Feature, 1 | -1][]) weights[f] = (weights[f] ?? 0) + WANT * say;
  return weights;
}

/** Say "more of this" (1) or "less of this" (-1), or pass null to take it back. */
export function setWant(profile: TasteProfile, feature: Feature, say: 1 | -1 | null): TasteProfile {
  const wants = { ...(profile.wants ?? {}) };
  if (say === null) delete wants[feature];
  else wants[feature] = say;
  return { ...profile, wants };
}

/** How likely this person is to enjoy this dish, from 0 to 1. */
export function score(profile: TasteProfile, features: Feature[]): number {
  return sigmoid(activation(tuned(profile), profile.bias, features));
}

/**
 * One step of online logistic regression.
 * `liked` is what the person told us; `rate` is how much to trust it
 * (a real meal counts for more than an onboarding swipe).
 */
export function learn(profile: TasteProfile, features: Feature[], liked: boolean, rate = 0.6): TasteProfile {
  if (features.length === 0) return profile;
  const predicted = score(profile, features);
  const error = (liked ? 1 : 0) - predicted;
  const step = (rate * error) / Math.sqrt(features.length);
  const weights: Weights = { ...profile.weights };
  for (const f of features) weights[f] = (weights[f] ?? 0) + step;
  return { ...profile, weights, bias: profile.bias + rate * error * 0.1, signals: profile.signals + 1 };
}

/** A direct nudge on named features, for reasons like "too heavy". */
export function nudge(profile: TasteProfile, changes: Partial<Record<Feature, number>>): TasteProfile {
  const weights: Weights = { ...profile.weights };
  for (const [f, d] of Object.entries(changes) as [Feature, number][]) weights[f] = (weights[f] ?? 0) + d;
  return { ...profile, weights };
}

/** The words people can steer with, in the order they're shown. Together they are all of FEATURES. */
export const WORD_GROUPS: { id: 'taste' | 'what' | 'how'; words: Feature[] }[] = [
  { id: 'taste', words: ['spicy', 'rich', 'light', 'creamy', 'crispy', 'fresh', 'smoky', 'herby', 'umami', 'salty', 'sweet', 'sour', 'classic', 'adventurous'] },
  { id: 'what', words: ['beef', 'poultry', 'lamb', 'pork', 'fish', 'shellfish', 'pasta', 'cheese', 'plant', 'egg', 'bread'] },
  { id: 'how', words: ['grilled', 'slow', 'fried', 'baked', 'raw'] },
];

const WORD_CONTAINS: Partial<Record<Feature, Contains>> = { beef: 'beef', pork: 'pork', lamb: 'meat', poultry: 'meat', fish: 'fish', shellfish: 'shellfish', cheese: 'dairy', egg: 'egg' };

/** True when their food rules already leave this out, so asking about it makes no sense. */
export function wordRuledOut(f: Feature, rules: Rule[]): boolean {
  const c = WORD_CONTAINS[f];
  return !!c && excludedBy(rules).has(c);
}

/** How many quick questions in one go. */
export const QUICK = 10;

/**
 * The flavours and foods to ask about this time, in random order: first what was never asked, so doing it again
 * always tells Lumesa something new. Leaves out what they already said they love or want less of, and what their
 * food rules exclude.
 */
export function quickDeck(profile: TasteProfile, random: () => number = Math.random, size = QUICK): Feature[] {
  const mixed = (list: Feature[]) => list.map((f) => [random(), f] as const).sort((a, b) => a[0] - b[0]).map(([, f]) => f);
  const words = FEATURES.filter((f) => !wordRuledOut(f, profile.rules));
  const open = words.filter((f) => profile.wants?.[f] === undefined);
  const asked = (f: Feature) => profile.swipes?.[f] !== undefined;
  const deck = [...mixed(open.filter((f) => !asked(f))), ...mixed(open.filter(asked))].slice(0, size);
  return deck.length > 0 ? deck : mixed(words).slice(0, size);
}

/** Remember a quick answer. Asked again later, the new answer replaces the old one. */
export function setSwipe(profile: TasteProfile, feature: Feature, say: 1 | 0 | -1): TasteProfile {
  return { ...profile, swipes: { ...(profile.swipes ?? {}), [feature]: say } };
}

const MEAT: Contains[] = ['meat', 'beef', 'pork'];
const EXCLUDES: Record<Rule, Contains[]> = {
  Vegetarian: [...MEAT, 'fish', 'shellfish'],
  Vegan: [...MEAT, 'fish', 'shellfish', 'dairy', 'egg'],
  Halal: ['pork', 'alcohol'],
  'No pork': ['pork'],
  'No beef': ['beef'],
  'No fish': ['fish'],
  'No shellfish': ['shellfish'],
  'No alcohol': ['alcohol'],
  'Gluten-free': ['gluten'],
  'Dairy-free': ['dairy'],
};

export function excludedBy(rules: Rule[]): Set<Contains> {
  const out = new Set<Contains>();
  for (const r of rules) for (const c of EXCLUDES[r]) out.add(c);
  return out;
}

/** A dish is allowed when the menu doesn't say it contains anything the person ruled out. */
export function allowed(dish: Dish, rules: Rule[]): boolean {
  const no = excludedBy(rules);
  return !dish.contains.some((c) => no.has(c));
}

/** Things the dish might contain that the person ruled out. These become "ask your waiter" flags. */
export function warningsFor(dish: Dish, rules: Rule[]): Contains[] {
  const no = excludedBy(rules);
  const flags = (dish.mayContain ?? []).filter((c) => no.has(c));
  // Halal: we can filter pork and alcohol, but can't know how other meat was prepared.
  if (rules.includes('Halal') && dish.contains.includes('meat') && !flags.includes('meat')) flags.push('meat');
  return flags;
}

function similarity(a: Feature[], b: Feature[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const set = new Set(a);
  const shared = b.filter((f) => set.has(f)).length;
  return shared / Math.sqrt(a.length * b.length);
}

/** The features that pushed this dish up for this person, strongest first. */
export function reasons(profile: TasteProfile, dish: Dish): Feature[] {
  const weights = tuned(profile);
  return dish.features
    .map((f) => [f, weights[f] ?? 0] as const)
    .filter(([, w]) => w > 0.05)
    .sort((a, b) => b[1] - a[1])
    .map(([f]) => f);
}

const FOOD: Dish['section'][] = ['starter', 'main'];

/** Everything the reveal needs to show one dish to this person. */
export function toPick(profile: TasteProfile, menu: Menu, dish: Dish, role: Pick['role'], also: Dish[] = []): Pick {
  const all = [dish, ...also];
  const disliked = [...new Set(all.flatMap((d) => dislikedIn(d, profile).map((i) => i.name)))];
  const drinks = profile.dislikes?.length ? { ...menu, dishes: menu.dishes.filter((d) => d.section !== 'drink' || dislikedIn(d, profile).length === 0) } : menu;
  return {
    dish,
    also: also.length > 0 ? also : undefined,
    role,
    score: score(profile, dish.features),
    why: reasons(profile, dish),
    warnings: [...new Set(all.flatMap((d) => warningsFor(d, profile.rules)))],
    pairing: pairingFor(dish, drinks, profile.rules, profile.drinks),
    disliked: disliked.length > 0 ? disliked : undefined,
  };
}

/** Say yes or no to a style of drink, or pass `null` to take the answer back. */
export function setDrink(profile: TasteProfile, style: DrinkStyle, liked: boolean | null): TasteProfile {
  const drinks = { ...(profile.drinks ?? {}) };
  if (liked === null) delete drinks[style];
  else drinks[style] = liked;
  return { ...profile, drinks };
}

/** A whole kind is out only when every one of its styles got a no. */
export function kindRuledOut(kind: DrinkKind, likes: TasteProfile['drinks'] = {}): boolean {
  const styles = STYLE_NAMES.filter((s) => DRINK_STYLES[s] === kind);
  return styles.length > 0 && styles.every((s) => likes[s] === false);
}

/** Remember, or forget, a flat no to a named dish. */
export function setAvoid(profile: TasteProfile, key: string, avoid: boolean): TasteProfile {
  const word = key.trim().toLowerCase();
  if (!word) return profile;
  const rest = (profile.avoid ?? []).filter((k) => k !== word);
  return { ...profile, avoid: avoid ? [...rest, word] : rest };
}

/** True when the person said a flat no to this kind of dish. */
export function avoided(dish: Dish, profile: TasteProfile): boolean {
  return (profile.avoid ?? []).some((k) => swipedOut(dish.name, k));
}

/**
 * Three picks with roles:
 *   best      = the highest score
 *   different = the best dish that isn't a near-copy of the first
 *   wildcard  = a dish the person would probably like that sits outside their usual pattern
 * Dishes with a ticked ingredient are left out, unless that leaves nothing at all.
 */
export function pick(profile: TasteProfile, menu: Menu): Pick[] {
  const fits = (d: Dish) => d.section !== 'drink' && allowed(d, profile.rules) && !avoided(d, profile);
  const able = menu.dishes.filter(fits);
  const liked = able.filter((d) => dislikedIn(d, profile).length === 0);
  const left = liked.length > 0 ? liked : able;
  let pool = left.filter((d) => FOOD.includes(d.section));
  if (pool.length === 0) pool = left;
  if (pool.length === 0) return [];

  // Mains first when scores are close: people ask "what should I get", not "which starter".
  const scored = pool
    .map((dish) => ({ dish, score: score(profile, dish.features) + (dish.section === 'main' ? 0.02 : 0) }))
    .sort((a, b) => b.score - a.score || a.dish.name.localeCompare(b.dish.name));

  const make = (entry: (typeof scored)[number], role: Pick['role']): Pick => ({ ...toPick(profile, menu, entry.dish, role), score: entry.score });

  const best = scored[0];
  const out: Pick[] = [make(best, 'best')];
  let rest = scored.slice(1);
  if (rest.length === 0) return out;

  const different = rest.find((e) => similarity(e.dish.features, best.dish.features) < 0.6) ?? rest[0];
  out.push(make(different, 'different'));
  rest = rest.filter((e) => e !== different);
  if (rest.length === 0) return out;

  // A wildcard is a stretch, not a dare: it still has to be something they'd probably like.
  const likely = rest.filter((e) => e.score >= 0.5);
  const floor = Math.min(0.35, rest[0].score);
  const wildcard = (likely.length > 0 ? likely : rest.filter((e) => e.score >= floor))
    .map((e) => {
      const novelty =
        1 - (similarity(e.dish.features, best.dish.features) + similarity(e.dish.features, different.dish.features)) / 2;
      const bold = e.dish.features.includes('adventurous') ? 0.15 : 0;
      return { e, value: 0.45 * e.score + 0.55 * novelty + bold };
    })
    .sort((a, b) => b.value - a.value)[0];
  const wild = (wildcard ?? { e: rest[0] }).e;
  out.push(make(wild, 'wildcard'));
  // Small plates are ordered several at a time: add two more, each unlike what's already on the table.
  if (menu.sharing) {
    let left = rest.filter((e) => e !== wild && e.score >= 0.45);
    for (let n = 0; n < SHARING_EXTRA && left.length > 0; n++) {
      const chosen = out.map((p) => p.dish.features);
      const next = left
        .map((e) => ({ e, value: e.score - 0.3 * Math.max(...chosen.map((f) => similarity(e.dish.features, f))) }))
        .sort((a, b) => b.value - a.value)[0].e;
      out.push(make(next, 'different'));
      left = left.filter((e) => e !== next);
    }
  }
  return out;
}

/** Every dish of a pick in the order it's eaten. One dish, unless it's a combination. */
export function platesOf(p: { dish: Dish; also?: Dish[] }): Dish[] {
  const at = (d: Dish) => (COURSES as readonly string[]).indexOf(d.section);
  return [p.dish, ...(p.also ?? [])].sort((a, b) => at(a) - at(b));
}

const orderable = (profile: TasteProfile, d: Dish) => allowed(d, profile.rules) && !avoided(d, profile);

/** The courses on this menu with something this person can have. Asking makes no sense for small plates: those come together. */
export function coursesOn(profile: TasteProfile, menu: Menu): Course[] {
  if (menu.sharing) return [];
  return COURSES.filter((c) => menu.dishes.some((d) => d.section === c && orderable(profile, d)));
}

const HEAVY: Feature[] = ['rich', 'creamy', 'fried', 'slow', 'cheese'];
const heavy = (d: Dish) => d.features.filter((f) => HEAVY.includes(f)).length >= 2;

/** How much worse two courses get for being eaten after each other: too alike, or both heavy. */
const clash = (a: Dish, b: Dish) => 0.4 * similarity(a.features, b.features) + (heavy(a) && heavy(b) ? 0.2 : 0);

/**
 * Picks for the courses they said they're having.
 *   none   = the usual three picks
 *   one    = three picks from that course
 *   more   = up to three combinations, one dish per course, that go well together
 * A course where every dish has a ticked ingredient is left out, unless that leaves nothing at all.
 */
export function pickCourses(profile: TasteProfile, menu: Menu, courses: Course[] = []): Pick[] {
  if (courses.length === 0 || menu.sharing) return pick(profile, menu);
  const lists = COURSES.filter((c) => courses.includes(c))
    .map((c) => pick(profile, { ...menu, dishes: menu.dishes.filter((d) => d.section === c || d.section === 'drink') }))
    .filter((l) => l.length > 0);
  if (lists.length === 0) return pick(profile, menu);
  const clean = lists.filter((l) => !l[0].disliked);
  const usable = clean.length > 0 ? clean : lists.slice(0, 1);
  if (usable.length === 1) return usable[0];

  const lead = usable.find((l) => l[0].dish.section === 'main') ?? usable[0];
  const others = usable.filter((l) => l !== lead);
  const used = new Set<string>();
  // As many combinations as the longest course allows: that course never repeats, so no two are the same.
  return Array.from({ length: Math.max(...usable.map((l) => l.length)) }, (_, i) => {
    const main = lead[i % lead.length];
    const also: Dish[] = [];
    for (const list of others) {
      const unused = list.filter((p) => !used.has(p.dish.id));
      const best = (unused.length > 0 ? unused : list)
        .map((p) => ({ dish: p.dish, value: p.score - Math.max(...[main.dish, ...also].map((d) => clash(d, p.dish))) }))
        .sort((a, b) => b.value - a.value)[0].dish;
      used.add(best.id);
      also.push(best);
    }
    return toPick(profile, menu, main.dish, i < lead.length ? main.role : 'different', also);
  });
}

/** How many extra plates to suggest on a sharing menu, on top of the usual three. */
const SHARING_EXTRA = 2;

const has = (d: Dish, ...fs: Feature[]) => fs.some((f) => d.features.includes(f));

/**
 * A simple pairing from what the menu offers. Returns nothing when there's no sensible match,
 * or when the only matches are drinks the person said no to.
 */
export function pairingFor(dish: Dish, menu: Menu, rules: Rule[], likes: TasteProfile['drinks'] = {}): Dish | undefined {
  const drinks = menu.dishes.filter((d) => d.section === 'drink' && d.drinkKind && allowed(d, rules));
  if (drinks.length === 0) return undefined;
  // With only a dessert: something sweet or sparkling, or nothing. Never a red by default.
  if (dish.section === 'dessert') {
    const fine = (d: Dish) => !(d.drinkStyle && likes[d.drinkStyle] === false) && !kindRuledOut(d.drinkKind!, likes);
    return drinks.find((d) => d.drinkStyle === 'white-sweet' && fine(d)) ?? drinks.find((d) => d.drinkKind === 'sparkling' && fine(d));
  }
  const order: NonNullable<Dish['drinkKind']>[] = has(dish, 'beef', 'lamb')
    ? ['red', 'beer', 'soft']
    : has(dish, 'spicy')
      ? ['beer', 'white', 'rose', 'sparkling', 'soft']
      : has(dish, 'slow', 'smoky')
        ? ['red', 'beer', 'soft']
        : has(dish, 'fish', 'shellfish', 'raw')
          ? ['white', 'sparkling', 'rose', 'soft']
          : has(dish, 'fried', 'crispy')
            ? ['beer', 'sparkling', 'white', 'soft']
            : has(dish, 'cheese', 'creamy', 'pasta')
              ? ['white', 'red', 'rose', 'soft']
              : has(dish, 'light', 'fresh', 'plant')
                ? ['white', 'rose', 'sparkling', 'soft']
                : ['red', 'white', 'beer', 'soft'];
  for (const kind of order) {
    if (kindRuledOut(kind, likes)) continue;
    // Within a kind: never a style they said no to, and a style they said yes to comes first.
    const fits = drinks.filter((d) => d.drinkKind === kind && !(d.drinkStyle && likes[d.drinkStyle] === false));
    const match = fits.find((d) => d.drinkStyle && likes[d.drinkStyle] === true) ?? fits[0];
    if (match) return match;
  }
  return undefined;
}

/**
 * What a verdict after the meal teaches. `reason` only applies to a miss.
 * A miss on several courses doesn't say which one, so each of them counts for less.
 */
export function verdict(profile: TasteProfile, dish: Dish, right: boolean, reason?: string, also: Dish[] = []): TasteProfile {
  if (reason === 'The place, not the pick') return { ...profile, signals: profile.signals + 1 };
  const plates = [dish, ...also];
  let next = profile;
  for (const d of plates) next = learn(next, d.features, right, right ? 1.0 : 1 / plates.length);
  // One meal is one signal, however many courses it had.
  if (next !== profile) next = { ...next, signals: profile.signals + 1 };
  if (!right) {
    if (reason === 'Too heavy') next = nudge(next, { rich: -0.4, creamy: -0.2, light: 0.3 });
    if (reason === 'Too plain') next = nudge(next, { classic: -0.3, adventurous: 0.3, spicy: 0.1 });
    if (reason === 'Too spicy') next = nudge(next, { spicy: -0.6 });
  }
  return next;
}

/** The words Lumesa noticed by itself, from swipes and meals, strongest first. For showing, not for picking. */
export function leanings(profile: TasteProfile): { likes: Feature[]; lessSo: Feature[] } {
  const said = profile.wants ?? {};
  const all = (Object.entries(noticed(profile)) as [Feature, number][]).filter(([f]) => said[f] === undefined).sort((a, b) => b[1] - a[1]);
  return {
    likes: all.filter(([, w]) => w > 0.1).slice(0, 6).map(([f]) => f),
    lessSo: all.filter(([, w]) => w < -0.1).reverse().slice(0, 4).map(([f]) => f),
  };
}

/** 1 to 5: how well Lumesa knows this person. Drives how bright their lamp is. */
export function lampLevel(profile: TasteProfile): 1 | 2 | 3 | 4 | 5 {
  // Saying it outright tells more than a swipe.
  const s = profile.signals + Object.values(profile.swipes ?? {}).filter((v) => v !== 0).length + 2 * Object.keys(profile.wants ?? {}).length;
  return s >= 40 ? 5 : s >= 20 ? 4 : s >= 8 ? 3 : s >= 3 ? 2 : 1;
}

const CRAVINGS: Record<NonNullable<Mood['craving']>, Partial<Record<Feature, number>>> = {
  pasta: { pasta: 1.4 },
  fish: { fish: 1.2, shellfish: 1.0 },
  meat: { beef: 1.0, lamb: 1.0, pork: 0.9, poultry: 0.8 },
  veggie: { plant: 1.2, beef: -0.8, lamb: -0.8, pork: -0.8, poultry: -0.6, fish: -0.4 },
  spicy: { spicy: 1.4 },
  comfort: { creamy: 0.7, rich: 0.6, classic: 0.6, fried: 0.5, cheese: 0.5 },
  surprise: { adventurous: 1.2, classic: -0.6 },
  none: {},
};

/** How much of "more of this" and "less of this" is left on a night with a craving. */
const TONIGHT = 0.5;
/** And a craving counts double, so N°1 really is what they feel like tonight. */
const CRAVE = 2;

const HUNGER: Record<NonNullable<Mood['hunger']>, Partial<Record<Feature, number>>> = {
  light: { light: 0.9, fresh: 0.5, rich: -0.7, fried: -0.5, creamy: -0.3 },
  normal: {},
  starving: { rich: 0.6, slow: 0.4, light: -0.5 },
};

/**
 * Tonight's taste: the saved profile, nudged by the mood. Used for picking only.
 * Not drinking means every alcoholic style counts as a no, so the pairing goes soft.
 */
export function withMood(profile: TasteProfile, mood: Mood | null | undefined): TasteProfile {
  if (!mood) return profile;
  let next = profile;
  if (mood.craving) {
    // Tonight beats in general: a craving for fish wins from "less fish", and from "more spicy" on another dish.
    // What they said still decides which fish, so it's folded in at part of its strength instead of dropped.
    const craving = Object.fromEntries(Object.entries(CRAVINGS[mood.craving]).map(([f, d]) => [f, d * CRAVE])) as Partial<Record<Feature, number>>;
    const weights: Weights = { ...next.weights };
    for (const [f, say] of Object.entries(next.swipes ?? {}) as [Feature, 1 | 0 | -1][]) {
      if (next.wants?.[f] === undefined && (say === 1 || !((craving[f] ?? 0) > 0))) weights[f] = (weights[f] ?? 0) + SWIPE * say;
    }
    for (const [f, say] of Object.entries(next.wants ?? {}) as [Feature, 1 | -1][]) {
      if (say === 1 || !((craving[f] ?? 0) > 0)) weights[f] = (weights[f] ?? 0) + WANT * TONIGHT * say;
    }
    next = nudge({ ...next, weights, wants: {}, swipes: {} }, craving);
  }
  if (mood.hunger) next = nudge(next, HUNGER[mood.hunger]);
  if (mood.drinking === 'none') {
    const drinks = { ...(next.drinks ?? {}) };
    for (const s of STYLE_NAMES) if (DRINK_STYLES[s] !== 'soft') drinks[s] = false;
    next = { ...next, drinks };
  }
  return next;
}
