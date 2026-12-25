import { dislikedIn } from './ingredients';
import { DRINK_STYLES, STYLE_NAMES, type Contains, type Mood, type Dish, type DrinkKind, type DrinkStyle, type Feature, type Menu, type Pick, type Rule, type TasteProfile, type Weights } from './types';

export const emptyProfile = (): TasteProfile => ({ weights: {}, bias: 0, signals: 0, rules: [], note: '' });

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

/** Each feature contributes equally, scaled so long feature lists don't dominate. */
function activation(weights: Weights, bias: number, features: Feature[]): number {
  if (features.length === 0) return bias;
  const sum = features.reduce((t, f) => t + (weights[f] ?? 0), 0);
  return bias + sum / Math.sqrt(features.length);
}

/** How likely this person is to enjoy this dish, from 0 to 1. */
export function score(profile: TasteProfile, features: Feature[]): number {
  return sigmoid(activation(profile.weights, profile.bias, features));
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
  return dish.features
    .map((f) => [f, profile.weights[f] ?? 0] as const)
    .filter(([, w]) => w > 0.05)
    .sort((a, b) => b[1] - a[1])
    .map(([f]) => f);
}

const FOOD: Dish['section'][] = ['starter', 'main'];

/** Everything the reveal needs to show one dish to this person. */
export function toPick(profile: TasteProfile, menu: Menu, dish: Dish, role: Pick['role']): Pick {
  const disliked = dislikedIn(dish, profile).map((i) => i.name);
  const drinks = profile.dislikes?.length ? { ...menu, dishes: menu.dishes.filter((d) => d.section !== 'drink' || dislikedIn(d, profile).length === 0) } : menu;
  return {
    dish,
    role,
    score: score(profile, dish.features),
    why: reasons(profile, dish),
    warnings: warningsFor(dish, profile.rules),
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
  const name = dish.name.toLowerCase();
  return (profile.avoid ?? []).some((k) => name.includes(k));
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

/** What a verdict after the meal teaches. `reason` only applies to a miss. */
export function verdict(profile: TasteProfile, dish: Dish, right: boolean, reason?: string): TasteProfile {
  if (reason === 'The place, not the pick') return { ...profile, signals: profile.signals + 1 };
  let next = learn(profile, dish.features, right, 1.0);
  if (!right) {
    if (reason === 'Too heavy') next = nudge(next, { rich: -0.4, creamy: -0.2, light: 0.3 });
    if (reason === 'Too plain') next = nudge(next, { classic: -0.3, adventurous: 0.3, spicy: 0.1 });
    if (reason === 'Too spicy') next = nudge(next, { spicy: -0.6 });
  }
  return next;
}

/** The words this person leans towards and away from, strongest first. For showing, not for picking. */
export function leanings(profile: TasteProfile): { likes: Feature[]; lessSo: Feature[] } {
  const all = (Object.entries(profile.weights) as [Feature, number][]).sort((a, b) => b[1] - a[1]);
  return {
    likes: all.filter(([, w]) => w > 0.1).slice(0, 6).map(([f]) => f),
    lessSo: all.filter(([, w]) => w < -0.1).reverse().slice(0, 4).map(([f]) => f),
  };
}

/** 1 to 5: how well Lumesa knows this person. Drives how bright their lamp is. */
export function lampLevel(profile: TasteProfile): 1 | 2 | 3 | 4 | 5 {
  const s = profile.signals;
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
  if (mood.craving) next = nudge(next, CRAVINGS[mood.craving]);
  if (mood.hunger) next = nudge(next, HUNGER[mood.hunger]);
  if (mood.drinking === 'none') {
    const drinks = { ...(next.drinks ?? {}) };
    for (const s of STYLE_NAMES) if (DRINK_STYLES[s] !== 'soft') drinks[s] = false;
    next = { ...next, drinks };
  }
  return next;
}
