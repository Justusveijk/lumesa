import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getUserAndRestaurant } from '@/lib/auth';
import { EU_ALLERGENS, type Allergen } from '@/lib/constants';
import type { Dish, AllergenConfirmation, Pairing, AiAllergens } from '@/types/db';
import { OnboardingFlow, type ReviewDish } from '@/components/onboarding/OnboardingFlow';
import type { DrinkOption } from '@/components/menu/PairingEditor';

// Gated by proxy.ts. Builds the review payload (dishes + present-allergen maps +
// pairings + drinks) so the client flow is resumable.
export default async function OnboardingPage() {
  const { userId, restaurant } = await getUserAndRestaurant();
  if (!userId) redirect('/login?next=/onboarding');
  if (restaurant?.status === 'live') redirect('/dashboard');

  let reviewDishes: ReviewDish[] = [];
  let drinks: DrinkOption[] = [];

  if (restaurant) {
    const supabase = await createClient();
    const { data: dishes } = await supabase
      .from('dishes')
      .select('*')
      .eq('restaurant_id', restaurant.id)
      .order('sort_order', { ascending: true });

    const dishList = (dishes ?? []) as Dish[];
    const dishIds = dishList.map((d) => d.id);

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

    drinks = dishList
      .filter((d) => d.category === 'drink')
      .map((d) => ({ id: d.id, name: d.name }));

    reviewDishes = dishList.map((dish) => {
      // Present map: confirmed rows if signed off, else the AI suggestion.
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
  }

  return (
    <OnboardingFlow
      initialRestaurant={restaurant}
      initialStep={restaurant?.onboarding_step ?? 1}
      reviewDishes={reviewDishes}
      drinks={drinks}
    />
  );
}
