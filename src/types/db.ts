// Row types for the MESA V1 schema (supabase/migrations/0001_init.sql).
import type {
  Allergen,
  DishCategory,
  DietFlags,
  FlavourTags,
  TagMaterial,
} from '@/lib/constants';

export type RestaurantStatus = 'onboarding' | 'live' | 'paused';

export interface Restaurant {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  address: string | null;
  city: string | null;
  cuisine: string | null;
  tag_material: TagMaterial | null;
  table_count: number | null;
  status: RestaurantStatus;
  went_live_at: string | null;
  onboarding_step: number;
  created_at: string;
}

export interface Dish {
  id: string;
  restaurant_id: string;
  name: string;
  description: string | null;
  price: number | null;
  category: DishCategory;
  flavour_tags: FlavourTags;
  diet_flags: DietFlags;
  is_active: boolean;
  parse_confidence: 'high' | 'low';
  sort_order: number | null;
  created_at: string;
}

export interface AllergenConfirmation {
  id: string;
  dish_id: string;
  allergen: Allergen;
  present: boolean;
  ai_suggested: boolean;
  confirmed_by: string;
  confirmed_at: string;
  created_at: string;
}

export interface Pairing {
  id: string;
  dish_id: string;
  drink_dish_id: string;
  note: string | null;
  created_at: string;
}

// Quiz answers stored verbatim in quiz_sessions.answers (jsonb). No PII.
export interface QuizAnswers {
  // Step 1 — mood
  mood?: string;
  // Step 2 — meal details
  hunger?: 'light' | 'regular' | 'hungry';
  occasion?: string;
  spice?: 0 | 1 | 2 | 3;
  // Step 3 — diets + allergens
  diets?: string[];
  avoid_allergens?: Allergen[];
}

export interface QuizSession {
  id: string;
  restaurant_id: string;
  answers: QuizAnswers;
  locale: string | null;
  created_at: string;
}

export interface RecommendationRow {
  id: string;
  session_id: string;
  dish_id: string;
  rank: 1 | 2 | 3;
  reasoning: string | null;
  pairing_dish_id: string | null;
  created_at: string;
}

export interface PilotApplication {
  id: string;
  email: string;
  source: string;
  created_at: string;
}

export interface TagOrder {
  id: string;
  restaurant_id: string;
  material: string;
  quantity: number;
  status: string;
  created_at: string;
}

// A ranked recommendation as returned to the diner UI.
export interface Recommendation {
  rank: 1 | 2 | 3;
  dish: Dish;
  reasoning: string;
  pairing?: { dish: Dish; note: string | null };
}

// A dish plus the allergens confirmed PRESENT on it (used by the hard filter).
export interface DishWithAllergens extends Dish {
  present_allergens: Allergen[];
}
