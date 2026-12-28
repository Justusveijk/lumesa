// Does Lumesa's taste model learn? A simulation with made-up diners whose real taste is known.
//
// Each diner has a hidden taste: a few features they love or dislike. They answer the swipe test
// and, after each meal, "Was I right?" from that hidden taste. Every menu is made up from the
// same 30 features the reader uses. After each meal we check how good N°1 really was for that
// diner, and compare with two baselines: a random dish, and the picks of a profile that never
// learns. Run it with: npm run learning
import { emptyProfile, pick, quickDeck, setSwipe, setWant, verdict } from './taste';
import { FEATURES, type Dish, type Feature, type Menu, type TasteProfile } from './types';

const PROTEINS: Feature[] = ['beef', 'pork', 'lamb', 'poultry', 'fish', 'shellfish', 'egg', 'cheese', 'plant', 'pasta', 'bread'];
const METHODS: Feature[] = ['raw', 'grilled', 'fried', 'slow', 'baked', 'fresh'];
const TASTES: Feature[] = ['rich', 'light', 'spicy', 'sweet', 'salty', 'sour', 'smoky', 'creamy', 'crispy', 'umami', 'herby'];

/** A small seeded random generator, so every run gives the same numbers. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = () => number;
const one = <T>(r: Rand, xs: readonly T[]) => xs[Math.floor(r() * xs.length)];

/** A hidden taste: 3 features loved, 2 disliked, the rest close to neutral. */
export function diner(r: Rand): Partial<Record<Feature, number>> {
  const w: Partial<Record<Feature, number>> = {};
  for (const f of FEATURES) w[f] = (r() - 0.5) * 0.4;
  const shuffled = [...FEATURES].sort(() => r() - 0.5);
  shuffled.slice(0, 3).forEach((f) => (w[f] = 1.5 + r()));
  shuffled.slice(3, 5).forEach((f) => (w[f] = -1.5 - r()));
  return w;
}

const truth = (taste: Partial<Record<Feature, number>>, features: Feature[]) => features.reduce((a, f) => a + (taste[f] ?? 0), 0) / Math.sqrt(features.length);

export function menu(r: Rand, size = 14): Menu {
  const dishes: Dish[] = Array.from({ length: size }, (_, i) => {
    const features = new Set<Feature>([one(r, PROTEINS), one(r, METHODS), one(r, TASTES)]);
    if (r() < 0.6) features.add(one(r, TASTES));
    if (r() < 0.3) features.add(r() < 0.5 ? 'classic' : 'adventurous');
    return { id: `d${i}`, name: `Dish ${i}`, section: i < 4 ? 'starter' : 'main', features: [...features], contains: [] } as Dish;
  });
  return { id: `m${Math.floor(r() * 1e9)}`, place: 'Test', dishes } as Menu;
}

/** How good a dish really was for this diner: 1 = the best dish on the menu, 0 = the worst. */
function quality(taste: Partial<Record<Feature, number>>, m: Menu, dish: Dish) {
  const food = m.dishes.filter((d) => d.section !== 'drink');
  const better = food.filter((d) => truth(taste, d.features) > truth(taste, dish.features)).length;
  return 1 - better / Math.max(1, food.length - 1);
}

export type Result = { meals: number; learned: number[]; frozen: number[]; random: number[]; topThird: number[] };

/**
 * Runs `diners` made-up people through the swipe test and `meals` meals each. Returns, per meal,
 * the average quality of N°1 (1 = the best dish on that menu) for the learning profile, for a
 * profile that only had the swipe test and never learned after, and for a random dish; and how
 * often the learning N°1 was in the diner's real top third. `says` is the chance that a diner tells
 * Lumesa about each thing they strongly love or dislike ("What do you love?").
 */
export function simulate(diners = 400, meals = 12, seed = 7, says = 0, rounds = 1): Result {
  const r = rng(seed);
  const sum = { learned: Array(meals).fill(0), frozen: Array(meals).fill(0), random: Array(meals).fill(0), topThird: Array(meals).fill(0) };
  for (let n = 0; n < diners; n++) {
    const taste = diner(r);
    let profile: TasteProfile = emptyProfile();
    if (says > 0) for (const f of FEATURES) if (Math.abs(taste[f] ?? 0) > 1 && r() < says) profile = setWant(profile, f, taste[f]! > 0 ? 1 : -1);
    // Then the quick questions, `rounds` times, answered honestly, with one answer in ten flipped (people aren't perfect).
    for (let k = 0; k < rounds; k++) {
      for (const f of quickDeck(profile, r)) {
        const liked = (taste[f] ?? 0) > 0;
        profile = setSwipe(profile, f, (r() < 0.1 ? !liked : liked) ? 1 : -1);
      }
    }
    const afterSwipes = profile;
    for (let k = 0; k < meals; k++) {
      const m = menu(r);
      const first = pick(profile, m)[0];
      const frozen = pick(afterSwipes, m)[0];
      const food = m.dishes.filter((d) => d.section !== 'drink');
      const q = quality(taste, m, first.dish);
      sum.learned[k] += q;
      sum.frozen[k] += quality(taste, m, frozen.dish);
      sum.random[k] += quality(taste, m, one(r, food));
      sum.topThird[k] += q >= 2 / 3 ? 1 : 0;
      // "Was I right?": yes when the dish really was in their top third, with one answer in ten flipped.
      const right = q >= 2 / 3;
      profile = verdict(profile, first.dish, r() < 0.1 ? !right : right);
    }
  }
  const avg = (xs: number[]) => xs.map((x) => Math.round((x / diners) * 1000) / 1000);
  return { meals, learned: avg(sum.learned), frozen: avg(sum.frozen), random: avg(sum.random), topThird: avg(sum.topThird) };
}
