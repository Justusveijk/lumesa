import { platesOf, tuned } from './taste';
import type { Contains, Dish, Feature, Pick, TasteProfile } from './types';

/**
 * Lumesa's lines are written from the features that actually drove the pick.
 * Rule: sure about the dish, honest about itself, never talking down to you.
 */
const BEST: Partial<Record<Feature, string>> = {
  slow: 'You always go slow-cooked. This is the one.',
  spicy: 'You like a bit of heat. This brings it.',
  creamy: 'Creamy is your thing. This is that, done right.',
  cheese: 'You never say no to cheese. I’m not about to start.',
  crispy: 'You like a crunch. Here it is.',
  fried: 'Fried, golden, exactly your speed.',
  rich: 'You go for the rich stuff. This delivers.',
  light: 'You keep it light. This is the smart order.',
  fresh: 'Fresh and bright, the way you like it.',
  raw: 'You’re a raw-bar person. This is your order.',
  smoky: 'Smoke and char, your kind of plate.',
  grilled: 'Off the grill, which is where you live.',
  fish: 'You lean towards fish. This is the best of it here.',
  shellfish: 'You said yes to shellfish. So, shellfish.',
  lamb: 'You said yes to lamb. So, lamb.',
  beef: 'You like your beef. This is the one to get.',
  poultry: 'You’re a chicken person. No shame. This one’s good.',
  pasta: 'You’re a pasta person. Easy call.',
  plant: 'You like your vegetables to do the talking. These do.',
  umami: 'Deep, savoury, hard to stop eating. Very you.',
  herby: 'Green, herby, fresh. Very you.',
  sweet: 'You’ve got a sweet streak. This plays to it.',
  salty: 'Salty in the best way. You’ll finish it.',
  adventurous: 'You like a risk. This is a good one.',
  classic: 'You like a classic done properly. This is that.',
};

const FALLBACK_BEST = 'I don’t know you well yet, but this is where I’d start.';
const DIFFERENT = [
  'A different direction, still very you.',
  'If the first one doesn’t speak to you, this will.',
  'Second place, but only just.',
];
const WILDCARD = [
  'Not your usual. Try it anyway.',
  'A bit outside your lane. That’s the point.',
  'The brave order. I think you’ll like it.',
];

const pickFrom = (list: string[], seed: string) => {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return list[h % list.length];
};

export function lineFor(pick: Pick): string {
  if (pick.role === 'wildcard') return pickFrom(WILDCARD, pick.dish.id);
  if (pick.role === 'different') return pickFrom(DIFFERENT, pick.dish.id);
  for (const f of pick.why) {
    const line = BEST[f];
    if (line) return line;
  }
  return FALLBACK_BEST;
}

const isLight = (d: Dish) => d.features.some((f) => f === 'light' || f === 'fresh' || f === 'raw');
const isBig = (d: Dish) => d.features.some((f) => f === 'rich' || f === 'slow' || f === 'creamy' || f === 'fried') && !isLight(d);

/** The line for a combination: about how the courses follow each other, not about one dish. */
export function comboLine(pick: Pick): string {
  const [first, second] = platesOf(pick);
  if (pick.role === 'wildcard') return pickFrom(WILDCARD, pick.dish.id);
  if (second.section === 'dessert') return 'Save some room. You’ll want both.';
  if (isLight(first) && isBig(second)) return 'Light first, then the big one.';
  if (isBig(first) && isLight(second)) return 'A rich start, then something lighter.';
  return 'Different enough to keep it interesting. Still very you.';
}

/**
 * "Burrata, roasted peppers" for one dish. Several get their short names, so the commas don't run together:
 * "Burrata, the Lamb shoulder and the Tiramisu". Reads on after "the".
 */
export function plateNames(plates: Dish[]): string {
  if (plates.length === 1) return plates[0].name;
  const names = plates.map((d) => d.name.split(',')[0].trim() || d.name);
  return `${names.slice(0, -1).join(', the ')} and the ${names[names.length - 1]}`;
}

export function pairingLine(pick: Pick): string | undefined {
  return pick.pairing ? `With the ${pick.pairing.name}.` : undefined;
}

const CONTAINS_WORD: Record<Contains, string> = {
  meat: 'meat that may not be halal',
  beef: 'beef',
  pork: 'pork',
  fish: 'fish',
  shellfish: 'shellfish',
  dairy: 'dairy',
  egg: 'egg',
  gluten: 'gluten',
  alcohol: 'alcohol',
  nuts: 'nuts',
  sesame: 'sesame',
  soy: 'soy',
};

export function warningWords(warnings: Contains[]): string | undefined {
  if (warnings.length === 0) return undefined;
  const words = warnings.map((w) => CONTAINS_WORD[w]);
  return words.length === 1 ? words[0] : `${words.slice(0, -1).join(', ')} or ${words[words.length - 1]}`;
}

const TITLES: Partial<Record<Feature, string>> = {
  slow: 'Slow-cooked loyalist',
  spicy: 'Heat seeker',
  cheese: 'Cheese devotee',
  creamy: 'Comfort seeker',
  crispy: 'Crunch chaser',
  fried: 'Crunch chaser',
  light: 'Light touch',
  fresh: 'Fresh thinker',
  raw: 'Raw-bar regular',
  fish: 'Sea lover',
  shellfish: 'Sea lover',
  rich: 'Maximalist',
  smoky: 'Smoke follower',
  grilled: 'Grill regular',
  plant: 'Green at heart',
  pasta: 'Pasta person',
  adventurous: 'Wildcard taker',
  classic: 'Classics keeper',
  umami: 'Savoury soul',
  beef: 'Steakhouse regular',
  lamb: 'Slow-cooked loyalist',
  sweet: 'Sweet tooth',
};

/** A short title for the person's taste, from their strongest preference. */
export function tasteTitle(profile: TasteProfile): string {
  const top = (Object.entries(tuned(profile)) as [Feature, number][])
    .filter(([, w]) => w > 0.1)
    .sort((a, b) => b[1] - a[1]);
  for (const [f] of top) {
    const title = TITLES[f];
    if (title) return title;
  }
  return 'Still a mystery';
}
