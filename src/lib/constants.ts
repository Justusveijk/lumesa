// Controlled vocabularies for MESA V1 (final spec §5, §9, §10).
// These are the single source of truth for allergens, flavour tags and diet
// flags. Menu parsing, the review screen, the diner quiz and the recommend
// route all import from here so the vocab never drifts.

// The 14 EU (NVWA) allergens, in the order the review grid presents them.
export const EU_ALLERGENS = [
  'gluten',
  'crustaceans',
  'eggs',
  'fish',
  'peanuts',
  'soybeans',
  'milk',
  'nuts',
  'celery',
  'mustard',
  'sesame',
  'sulphites',
  'lupin',
  'molluscs',
] as const;
export type Allergen = (typeof EU_ALLERGENS)[number];

export const ALLERGEN_LABELS: Record<Allergen, string> = {
  gluten: 'Gluten',
  crustaceans: 'Crustaceans',
  eggs: 'Eggs',
  fish: 'Fish',
  peanuts: 'Peanuts',
  soybeans: 'Soybeans',
  milk: 'Milk',
  nuts: 'Tree nuts',
  celery: 'Celery',
  mustard: 'Mustard',
  sesame: 'Sesame',
  sulphites: 'Sulphites',
  lupin: 'Lupin',
  molluscs: 'Molluscs',
};

// Dish categories (matches the dishes.category check constraint).
export const DISH_CATEGORIES = [
  'starter',
  'main',
  'dessert',
  'side',
  'drink',
  'snack',
] as const;
export type DishCategory = (typeof DISH_CATEGORIES)[number];

export const DRINK_CATEGORY: DishCategory = 'drink';

// Flavour-tag controlled vocab (spec §9 step 2).
export const MOOD_FITS = [
  'comforting',
  'fresh',
  'rich',
  'adventurous',
  'light',
] as const;
export type MoodFit = (typeof MOOD_FITS)[number];

export const PORTIONS = ['small', 'regular', 'large'] as const;
export type Portion = (typeof PORTIONS)[number];

export const TEXTURES = ['crispy', 'creamy', 'tender', 'crunchy'] as const;
export type Texture = (typeof TEXTURES)[number];

export const RICHNESS_LEVELS = [1, 2, 3] as const; // 1-3
export const SPICE_LEVELS = [0, 1, 2, 3] as const; // 0-3

export interface FlavourTags {
  mood_fit?: MoodFit;
  richness?: 1 | 2 | 3;
  spice?: 0 | 1 | 2 | 3;
  portion?: Portion;
  shareable?: boolean;
  texture?: Texture;
}

// Diet flags the diner can filter on and the chef can set. Booleans keyed here.
export const DIET_FLAGS = [
  'vegetarian',
  'vegan',
  'pescatarian',
  'halal',
  'kosher',
  'gluten_free',
  'dairy_free',
  'nut_free',
  'contains_alcohol',
] as const;
export type DietFlag = (typeof DIET_FLAGS)[number];

export const DIET_LABELS: Record<DietFlag, string> = {
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
  pescatarian: 'Pescatarian',
  halal: 'Halal',
  kosher: 'Kosher',
  gluten_free: 'Gluten free',
  dairy_free: 'Dairy free',
  nut_free: 'Nut free',
  contains_alcohol: 'Contains alcohol',
};

export type DietFlags = Partial<Record<DietFlag, boolean>>;

// The diets a diner can request. Requesting one excludes dishes that fail it.
// Maps a requested diet to the dish diet_flag that must be true for a dish to
// qualify (spec §10 hard filter alongside the allergen intersection).
export const DINER_DIETS: { key: DietFlag; label: string }[] = [
  { key: 'vegetarian', label: 'Vegetarian' },
  { key: 'vegan', label: 'Vegan' },
  { key: 'pescatarian', label: 'Pescatarian' },
  { key: 'halal', label: 'Halal' },
  { key: 'gluten_free', label: 'Gluten free' },
  { key: 'dairy_free', label: 'Dairy free' },
];

// Tag materials (spec §4 / §9 picker).
export const TAG_MATERIALS = [
  { key: 'steel', label: 'Brushed steel' },
  { key: 'wood', label: 'Dark wood' },
  { key: 'recycled', label: 'Recycled' },
] as const;
export type TagMaterial = (typeof TAG_MATERIALS)[number]['key'];

// Cuisine options for onboarding step 1.
export const CUISINES = [
  'European',
  'Italian',
  'French',
  'Mediterranean',
  'Dutch',
  'Asian',
  'Japanese',
  'Middle Eastern',
  'Indian',
  'Mexican',
  'American',
  'Fusion',
  'Other',
] as const;
