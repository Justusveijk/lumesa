export interface Restaurant {
  id: string;
  slug: string;
  name: string;
  address: string | null;
  city: string;
  country: string;
  brand_primary_color: string;
  logo_url: string | null;
  owner_email: string;
  subscription_status: 'trial' | 'active' | 'past_due' | 'cancelled';
  pilot_until: string | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  created_at: string;
}

export type DishCategory =
  | 'starter'
  | 'main'
  | 'dessert'
  | 'side'
  | 'drink_wine'
  | 'drink_cocktail'
  | 'drink_beer'
  | 'drink_nonalc'
  | 'other';

export type HungerFit = 'light' | 'medium' | 'hungry';

export interface Dish {
  id: string;
  restaurant_id: string;
  name: string;
  description: string | null;
  price: number | null;
  category: DishCategory;
  flavor_tags: string[];
  dietary_tags: string[];
  hunger_fit: HungerFit;
  pairing_dish_ids: string[];
  ingredients: string[];
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export type DinerIntent = 'drinks' | 'dinner' | 'both';

export interface QuizSession {
  id: string;
  restaurant_id: string;
  diner_intent: DinerIntent | null;
  hunger_level: string | null;
  vibe_tags: string[];
  avoid_tags: string[];
  recommended_dish_ids: string[];
  ordered_dish_ids: string[];
  ordered_at: string | null;
  device_hash: string | null;
  created_at: string;
}

export interface QuizAnswers {
  intent: DinerIntent;
  hunger?: string;
  vibe?: string[];
  avoid?: string[];
  drink_style?: string;
  alcohol_pref?: string;
}

export interface Recommendation {
  dish: Dish;
  reasoning: string;
  paired_drink?: Dish;
}

export interface Owner {
  id: string;
  email: string;
  restaurant_id: string;
  role: 'owner' | 'staff';
  created_at: string;
}

export interface Insight {
  id: string;
  restaurant_id: string;
  week_of: string;
  cravings_gap: unknown[];
  bev_attach_rate: number | null;
  top_recommended: unknown[];
  hidden_heroes: unknown[];
  total_quizzes: number;
  created_at: string;
}

export interface IngredientDefinition {
  id: string;
  ingredient: string;
  language: string;
  definition: string;
  created_at: string;
}

export interface WaiterSignal {
  id: string;
  restaurant_id: string;
  quiz_session_id: string | null;
  table_identifier: string | null;
  signal_type: string;
  acknowledged: boolean;
  created_at: string;
}

export interface PilotApplication {
  id: string;
  restaurant_name: string;
  contact_email: string;
  contact_name: string | null;
  phone: string | null;
  city: string | null;
  created_at: string;
}
