'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { DishCard } from '@/components/menu/DishCard';
import type { DrinkOption } from '@/components/menu/PairingEditor';
import type { ReviewDish } from '@/components/onboarding/OnboardingFlow';
import { DISH_CATEGORIES, type Allergen } from '@/lib/constants';
import type { Dish } from '@/types/db';

// Menu tab manager (spec §11): inline edit (reused DishCard), 86 toggle, add
// dish, allergen re-confirm on change — all handled inside DishCard.
export function MenuManager({
  restaurantId,
  initial,
  drinks,
}: {
  restaurantId: string;
  initial: ReviewDish[];
  drinks: DrinkOption[];
}) {
  const [items, setItems] = useState<ReviewDish[]>(initial);
  const [adding, setAdding] = useState(false);

  async function addDish() {
    setAdding(true);
    try {
      const res = await fetch('/api/dishes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          restaurant_id: restaurantId,
          name: 'New dish',
          category: DISH_CATEGORIES[1],
        }),
      });
      const { dish, error } = await res.json();
      if (!res.ok) throw new Error(error);
      const present: Partial<Record<Allergen, boolean>> = {};
      setItems((prev) => [{ dish: dish as Dish, present, pairings: [] }, ...prev]);
    } catch {
      toast.error('Could not add a dish.');
    } finally {
      setAdding(false);
    }
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-display text-3xl tracking-display text-bone">Menu</h1>
        <button
          type="button"
          onClick={addDish}
          disabled={adding}
          className="rounded-full border border-line px-4 py-2 font-mono text-[10px] uppercase tracking-eyebrow text-bone-soft hover:border-bone-soft hover:text-bone disabled:opacity-50"
        >
          + Add dish
        </button>
      </div>

      {items.length === 0 ? (
        <p className="py-16 text-center font-body text-bone-soft">
          No dishes yet. Add one to get started.
        </p>
      ) : (
        <div className="divide-y divide-line">
          {items.map((r) => (
            <DishCard
              key={r.dish.id}
              dish={r.dish}
              initialPresent={r.present}
              pairings={r.pairings}
              drinks={drinks}
              mode="menu"
              onRemoved={(id) => setItems((prev) => prev.filter((x) => x.dish.id !== id))}
            />
          ))}
        </div>
      )}
    </div>
  );
}
