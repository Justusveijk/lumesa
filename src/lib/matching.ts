import { getSupabaseAdmin } from './supabase/admin';
import { DRINK_CATEGORY, type Allergen } from './constants';
import type { Dish, DishWithAllergens, QuizAnswers, Pairing } from '@/types/db';

// ---------------------------------------------------------------------------
// Safety-critical candidate selection (spec §10). The allergen HARD FILTER runs
// FIRST and is absolute: a dish whose confirmed-present allergens intersect the
// diner's avoided set can never appear, and only dishes the chef has signed off
// (allergens_confirmed) are ever considered. Flavour scoring only ranks what is
// already safe. Never widen this to unconfirmed or unsafe dishes.
// ---------------------------------------------------------------------------

const HUNGER_TO_PORTION: Record<string, string> = {
  light: 'small',
  regular: 'regular',
  hungry: 'large',
};

export interface CandidateResult {
  candidates: DishWithAllergens[]; // safe, ranked, capped (~8)
  safeCount: number; // total safe food dishes before the cap
  totalActive: number; // active confirmed food dishes on the menu
}

export async function getSafeCandidates(
  restaurantId: string,
  answers: QuizAnswers
): Promise<CandidateResult> {
  const admin = getSupabaseAdmin();

  // Active food dishes (drinks are pairings). We deliberately do NOT filter on
  // the denormalised `allergens_confirmed` flag here: "confirmed" is derived
  // below from the presence of allergen_confirmations rows — the single source
  // of truth — so the recommender can never be broken by a drifted boolean.
  const { data: dishRows, error: dishErr } = await admin
    .from('dishes')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .eq('is_active', true)
    .neq('category', DRINK_CATEGORY);
  // A real DB error must NOT masquerade as "nothing safe" — throw so the route
  // can show a genuine error only in that case (Fix Pack: resilience rule).
  if (dishErr) {
    throw new Error(`dish query failed: ${dishErr.message} (${dishErr.code})`);
  }

  const activeFood = (dishRows ?? []) as Dish[];
  if (activeFood.length === 0) {
    console.log(`[recommend] restaurant=${restaurantId} active-food=0`);
    return { candidates: [], safeCount: 0, totalActive: 0 };
  }

  // One pass over the confirmations for these dishes:
  //  - existence of any row  => the dish is chef-confirmed (eligible)
  //  - rows with present=true => the allergens to hard-filter on
  const { data: confRows, error: confErr } = await admin
    .from('allergen_confirmations')
    .select('dish_id, allergen, present')
    .in(
      'dish_id',
      activeFood.map((d) => d.id)
    );
  if (confErr) {
    throw new Error(`confirmation query failed: ${confErr.message} (${confErr.code})`);
  }

  const confirmedIds = new Set<string>();
  const presentByDish = new Map<string, Set<Allergen>>();
  (confRows ?? []).forEach((c) => {
    confirmedIds.add(c.dish_id);
    if (c.present) {
      const set = presentByDish.get(c.dish_id) ?? new Set<Allergen>();
      set.add(c.allergen as Allergen);
      presentByDish.set(c.dish_id, set);
    }
  });

  const dishes = activeFood.filter((d) => confirmedIds.has(d.id));
  console.log(
    `[recommend] restaurant=${restaurantId} active-food=${activeFood.length} ` +
      `confirmed(rows)=${dishes.length}`
  );
  if (dishes.length === 0) {
    return { candidates: [], safeCount: 0, totalActive: activeFood.length };
  }

  const avoided = new Set<Allergen>(answers.avoid_allergens ?? []);
  const requiredDiets = answers.diets ?? [];

  // HARD FILTER — allergen intersection then diet flags.
  const safe: DishWithAllergens[] = [];
  for (const dish of dishes) {
    const present = presentByDish.get(dish.id) ?? new Set<Allergen>();

    // Allergen intersection: any overlap disqualifies, absolutely.
    let blocked = false;
    for (const a of avoided) {
      if (present.has(a)) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    // Diet flags: the dish must positively satisfy every requested diet.
    const diet = dish.diet_flags ?? {};
    const passesDiets = requiredDiets.every((d) => diet[d as keyof typeof diet] === true);
    if (!passesDiets) continue;

    safe.push({ ...dish, present_allergens: Array.from(present) });
  }

  const scored = safe
    .map((dish) => ({ dish, score: scoreDish(dish, answers) }))
    .sort((a, b) => b.score - a.score || (a.dish.price ?? 0) - (b.dish.price ?? 0));

  return {
    candidates: scored.slice(0, 8).map((s) => s.dish),
    safeCount: safe.length,
    totalActive: dishes.length,
  };
}

function scoreDish(dish: Dish, answers: QuizAnswers): number {
  let score = 0;
  const f = dish.flavour_tags ?? {};

  if (answers.mood && f.mood_fit === answers.mood) score += 3;

  if (answers.spice != null && f.spice != null) {
    const diff = Math.abs(f.spice - answers.spice);
    if (diff === 0) score += 2;
    else if (diff === 1) score += 1;
  }

  if (answers.hunger && f.portion) {
    if (f.portion === HUNGER_TO_PORTION[answers.hunger]) score += 1;
  }

  // Groups tend to want shareable plates.
  if (answers.occasion === 'friends' && f.shareable) score += 1;

  return score;
}

// Active drinks for pairing (spec §10). Public read via service role.
export async function getActiveDrinks(restaurantId: string): Promise<Dish[]> {
  const { data } = await getSupabaseAdmin()
    .from('dishes')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .eq('is_active', true)
    .eq('category', DRINK_CATEGORY);
  return (data ?? []) as Dish[];
}

// Explicit chef-set pairings for a set of dishes.
export async function getPairingsFor(dishIds: string[]): Promise<Map<string, Pairing[]>> {
  const map = new Map<string, Pairing[]>();
  if (dishIds.length === 0) return map;
  const { data } = await getSupabaseAdmin()
    .from('pairings')
    .select('*')
    .in('dish_id', dishIds);
  (data ?? []).forEach((p) => {
    const list = map.get(p.dish_id) ?? [];
    list.push(p as Pairing);
    map.set(p.dish_id, list);
  });
  return map;
}
