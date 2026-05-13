import type { Dish, QuizAnswers } from '@/types/db';
import { getSupabaseAdmin } from './supabase/admin';

const FOOD_CATEGORIES = ['starter', 'main', 'dessert', 'side'];
const DRINK_CATEGORIES = ['drink_wine', 'drink_cocktail', 'drink_beer', 'drink_nonalc'];

export async function findCandidates(
  restaurantId: string,
  answers: QuizAnswers
): Promise<Dish[]> {
  const { data: allDishes } = await getSupabaseAdmin()
    .from('dishes')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .eq('is_active', true);

  if (!allDishes || allDishes.length === 0) return [];

  const isDrinksOnly = answers.intent === 'drinks';
  const targetCategories = isDrinksOnly ? DRINK_CATEGORIES : FOOD_CATEGORIES;

  const filtered = allDishes.filter((dish: Dish) => {
    if (!targetCategories.includes(dish.category)) return false;

    if (answers.avoid && answers.avoid.length > 0) {
      const avoidMap: Record<string, string> = {
        'Vegetarian': 'contains_pork,contains_seafood',
        'Vegan': 'contains_pork,contains_seafood,dairy',
        'Gluten-free': 'gluten',
        'No dairy': 'dairy',
        'No pork': 'pork',
        'No seafood': 'seafood',
        'No alcohol': 'alcohol',
      };

      for (const avoidTag of answers.avoid) {
        const conflicts = avoidMap[avoidTag]?.split(',') || [];
        for (const conflict of conflicts) {
          if (dish.dietary_tags.some((dt) => dt.includes(conflict))) {
            return false;
          }
        }
      }
    }

    return true;
  });

  const scored = filtered.map((dish: Dish) => {
    let score = 0;

    if (answers.vibe && answers.vibe.length > 0) {
      for (const vibe of answers.vibe) {
        const vibeToFlavor: Record<string, string[]> = {
          'Comfort': ['rich', 'hearty', 'savory', 'umami'],
          'Adventurous': ['spicy', 'smoky', 'earthy', 'briny'],
          'Fresh and light': ['fresh', 'light', 'citrusy', 'herbal'],
          'Indulgent': ['rich', 'sweet', 'hearty', 'umami'],
          'Smoky': ['smoky', 'earthy', 'savory'],
          'Spicy': ['spicy', 'smoky'],
        };
        const matchingFlavors = vibeToFlavor[vibe] || [];
        for (const flavor of matchingFlavors) {
          if (dish.flavor_tags.includes(flavor)) score += 2;
        }
      }
    }

    if (answers.hunger && dish.hunger_fit) {
      const hungerMap: Record<string, string> = {
        'Light bite': 'light',
        'Proper meal': 'medium',
        'Really hungry': 'hungry',
      };
      if (dish.hunger_fit === hungerMap[answers.hunger]) score += 1;
    }

    if (answers.drink_style) {
      const styleToFlavor: Record<string, string[]> = {
        'Refreshing': ['fresh', 'citrusy', 'light'],
        'Indulgent': ['rich', 'sweet', 'hearty'],
        'Classic': ['savory', 'earthy', 'herbal'],
        'Adventurous': ['spicy', 'smoky', 'briny'],
      };
      const matchingFlavors = styleToFlavor[answers.drink_style] || [];
      for (const flavor of matchingFlavors) {
        if (dish.flavor_tags.includes(flavor)) score += 2;
      }
    }

    return { dish, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 5).map((s) => s.dish);
}

export async function findPairedDrink(
  restaurantId: string,
  dish: Dish
): Promise<Dish | null> {
  if (dish.pairing_dish_ids && dish.pairing_dish_ids.length > 0) {
    const { data } = await getSupabaseAdmin()
      .from('dishes')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .in('id', dish.pairing_dish_ids)
      .eq('is_active', true)
      .limit(1);

    if (data && data.length > 0) return data[0];
  }

  const { data: drinks } = await getSupabaseAdmin()
    .from('dishes')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .eq('is_active', true)
    .in('category', ['drink_wine', 'drink_cocktail', 'drink_beer', 'drink_nonalc'])
    .limit(5);

  if (!drinks || drinks.length === 0) return null;

  const scored = drinks.map((drink: Dish) => {
    let score = 0;
    for (const tag of dish.flavor_tags) {
      if (drink.flavor_tags.includes(tag)) score += 1;
    }
    return { drink, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.drink || null;
}
