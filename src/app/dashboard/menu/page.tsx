import { createClient } from '@/lib/supabase/server';
import { getUserAndRestaurant } from '@/lib/auth';
import { EU_ALLERGENS, type Allergen } from '@/lib/constants';
import type { Dish, AllergenConfirmation, Pairing, AiAllergens } from '@/types/db';
import { MenuManager } from '@/components/dashboard/MenuManager';
import type { ReviewDish } from '@/components/onboarding/OnboardingFlow';
import type { DrinkOption } from '@/components/menu/PairingEditor';

export const dynamic = 'force-dynamic';

export default async function MenuPage() {
  const { restaurant } = await getUserAndRestaurant();
  if (!restaurant) return null;

  const supabase = await createClient();
  const { data: dishRows } = await supabase
    .from('dishes')
    .select('*')
    .eq('restaurant_id', restaurant.id)
    .order('sort_order', { ascending: true });

  const dishes = (dishRows ?? []) as Dish[];
  const dishIds = dishes.map((d) => d.id);

  let confirmations: AllergenConfirmation[] = [];
  let pairings: Pairing[] = [];
  if (dishIds.length > 0) {
    const [{ data: conf }, { data: pair }] = await Promise.all([
      supabase.from('allergen_confirmations').select('*').in('dish_id', dishIds),
      supabase.from('pairings').select('*').in('dish_id', dishIds),
    ]);
    confirmations = (conf ?? []) as AllergenConfirmation[];
    pairings = (pair ?? []) as Pairing[];
  }

  const drinks: DrinkOption[] = dishes
    .filter((d) => d.category === 'drink')
    .map((d) => ({ id: d.id, name: d.name }));

  const items: ReviewDish[] = dishes.map((dish) => {
    const present: Partial<Record<Allergen, boolean>> = {};
    if (dish.allergens_confirmed) {
      confirmations
        .filter((c) => c.dish_id === dish.id)
        .forEach((c) => {
          present[c.allergen] = c.present;
        });
    } else {
      const ai = (dish.ai_allergens ?? {}) as AiAllergens;
      for (const a of EU_ALLERGENS) present[a] = ai[a]?.present ?? false;
    }
    return {
      dish,
      present,
      pairings: pairings
        .filter((p) => p.dish_id === dish.id)
        .map((p) => ({ id: p.id, drink_dish_id: p.drink_dish_id, note: p.note })),
    };
  });

  return <MenuManager restaurantId={restaurant.id} initial={items} drinks={drinks} />;
}
