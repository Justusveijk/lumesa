/** The fixed vocabulary every dish is described in. The menu reader must use exactly these. */
export const FEATURES = [
  // what it is
  'beef', 'pork', 'lamb', 'poultry', 'fish', 'shellfish', 'egg', 'cheese', 'plant', 'pasta', 'bread',
  // how it's made
  'raw', 'grilled', 'fried', 'slow', 'baked', 'fresh',
  // how it tastes
  'rich', 'light', 'spicy', 'sweet', 'salty', 'sour', 'smoky', 'creamy', 'crispy', 'umami', 'herby',
  // how it feels
  'classic', 'adventurous',
] as const;
export type Feature = (typeof FEATURES)[number];

/** Things a food rule can exclude. `meat` covers beef, pork, lamb and poultry. */
export const CONTAINS = ['meat', 'beef', 'pork', 'fish', 'shellfish', 'dairy', 'egg', 'gluten', 'alcohol', 'nuts', 'sesame', 'soy'] as const;
export type Contains = (typeof CONTAINS)[number];

export const RULES = [
  'Vegetarian', 'Vegan', 'Halal', 'No pork', 'No beef', 'No fish', 'No shellfish', 'No alcohol', 'Gluten-free', 'Dairy-free',
] as const;
export type Rule = (typeof RULES)[number];

export type Section = 'starter' | 'main' | 'side' | 'dessert' | 'drink';
/** The courses someone can say they're having tonight, in the order they're eaten. */
export const COURSES = ['starter', 'main', 'dessert'] as const;
export type Course = (typeof COURSES)[number];
export type DrinkKind = 'red' | 'white' | 'rose' | 'sparkling' | 'beer' | 'cocktail' | 'soft';

/** Finer than a kind: not every red wine is the same. Each style belongs to one kind. */
export const DRINK_STYLES = {
  'red-light': 'red',
  'red-bold': 'red',
  'white-crisp': 'white',
  'white-rich': 'white',
  'white-sweet': 'white',
  rose: 'rose',
  sparkling: 'sparkling',
  'beer-lager': 'beer',
  'beer-wheat': 'beer',
  'beer-hoppy': 'beer',
  'beer-dark': 'beer',
  'cocktail-fruity': 'cocktail',
  'cocktail-sour': 'cocktail',
  'cocktail-strong': 'cocktail',
  soft: 'soft',
  zero: 'soft',
} as const satisfies Record<string, DrinkKind>;
export type DrinkStyle = keyof typeof DRINK_STYLES;
export const STYLE_NAMES = Object.keys(DRINK_STYLES) as DrinkStyle[];

export type Dish = {
  id: string;
  name: string;
  section: Section;
  price?: string;
  /** Features from the fixed vocabulary that describe this dish. */
  features: Feature[];
  /** What the menu says, or clearly implies, the dish contains. */
  contains: Contains[];
  /** What it might contain but the menu doesn't say. Used for warnings only. */
  mayContain?: Contains[];
  /** Only for drinks. */
  drinkKind?: DrinkKind;
  /** Only for drinks, when the menu makes it clear. Always a style of `drinkKind`. */
  drinkStyle?: DrinkStyle;
  /** Food only: what's in it, from the menu's description (or what the dish usually is). */
  about?: string;
  /** The menu marks it as recommended, a house special or the chef's pick. */
  recommended?: boolean;
  /** Only for drinks whose name doesn't explain itself: one plain sentence on what it is. */
  note?: string;
};

export type Menu = {
  id: string;
  place: string;
  dishes: Dish[];
  /** 'scan' menus were read from a photo; 'owner' menus were confirmed by the restaurant. */
  source: 'scan' | 'web' | 'owner' | 'demo';
  scannedAt: string;
  /** Small plates meant for sharing (tapas, izakaya, mezze): picks are ordered together. */
  sharing?: boolean;
  /** True when it was read at another branch with the same name: it may differ here. */
  borrowed?: boolean;
  /** True when this user's scan created the menu. */
  firstScan?: boolean;
  /** The server's id for this one scan, used to tie it to a real place afterwards. */
  scanId?: string;
  /** True when the server already saved it under a real place. */
  linked?: boolean;
  /** For a menu found online: which meal it is for, when the website said so. */
  meal?: 'dinner' | 'lunch' | 'breakfast' | 'all-day';
};

export type Weights = Partial<Record<Feature, number>>;

export type TasteProfile = {
  weights: Weights;
  bias: number;
  /** How many signals (swipes and meal verdicts) shaped this profile. */
  signals: number;
  rules: Rule[];
  note: string;
  /** Words from dishes the person said a flat no to ("oyster"). Dishes with these in the name are never picked. */
  avoid?: string[];
  /** What the person said themselves: 1 = more of this, -1 = less of this. Weighs more than anything Lumesa works out. */
  wants?: Partial<Record<Feature, 1 | -1>>;
  /** Quick yes-or-no answers about one flavour or kind of food: 1 = yes, -1 = no, 0 = asked, no opinion. */
  swipes?: Partial<Record<Feature, 1 | 0 | -1>>;
  /** Ids of ingredients ticked as "not for me" (src/engine/ingredients.ts). Taste, not allergies. */
  dislikes?: string[];
  /** Drink styles the person said yes or no to. A no is never paired. */
  drinks?: Partial<Record<DrinkStyle, boolean>>;
};

export type PickRole = 'best' | 'different' | 'wildcard';

export type Pick = {
  /** The dish this pick is about. For a combination: the main, or the first course when there is no main. */
  dish: Dish;
  /** The other courses of a combination, in the order they're eaten. */
  also?: Dish[];
  role: PickRole;
  score: number;
  /** The features that drove this pick, strongest first. Used to write the line. */
  why: Feature[];
  warnings: Contains[];
  pairing?: Dish;
  /** Ticked ingredients this dish has anyway. Only filled when nothing on the menu was without them. */
  disliked?: string[];
};

/** Tonight's vibe, asked while the menu is read. It shapes this visit only, never the saved taste. */
export type Mood = {
  hunger?: 'light' | 'normal' | 'starving';
  drinking?: 'none' | 'some' | 'lots';
  craving?: 'pasta' | 'fish' | 'meat' | 'veggie' | 'spicy' | 'comfort' | 'surprise' | 'none';
  /** What they're having. Empty or missing: they didn't say, so pick as usual. */
  courses?: Course[];
};
