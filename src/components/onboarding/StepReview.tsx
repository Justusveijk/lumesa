'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { DishCard } from '@/components/menu/DishCard';
import type { DrinkOption } from '@/components/menu/PairingEditor';
import type { ReviewDish } from './OnboardingFlow';
import { DISH_CATEGORIES, type Allergen } from '@/lib/constants';
import type { Dish } from '@/types/db';

interface StepReviewProps {
  restaurantId: string;
  reviewDishes: ReviewDish[];
  drinks: DrinkOption[];
  onContinue: () => void;
  // Reports live counts up so the step indicator + Go-Live stay in sync (§5).
  onCounts?: (counts: { dishCount: number; confirmedCount: number }) => void;
}

export function StepReview({
  restaurantId,
  reviewDishes,
  drinks,
  onContinue,
  onCounts,
}: StepReviewProps) {
  const [items, setItems] = useState<ReviewDish[]>(reviewDishes);
  const [confirmed, setConfirmed] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(reviewDishes.map((r) => [r.dish.id, r.dish.allergens_confirmed]))
  );
  const [adding, setAdding] = useState(false);

  const confirmedCount = useMemo(
    () => Object.values(confirmed).filter(Boolean).length,
    [confirmed]
  );
  const total = items.length;
  const allConfirmed = total > 0 && confirmedCount === total;

  // Keep the parent's live counts in step with what the chef sees here.
  useEffect(() => {
    onCounts?.({ dishCount: total, confirmedCount });
  }, [total, confirmedCount, onCounts]);

  // Unconfirmed first so attention lands where it is needed (spec §9).
  const ordered = useMemo(() => {
    return [...items].sort((a, b) => {
      const ca = confirmed[a.dish.id] ? 1 : 0;
      const cb = confirmed[b.dish.id] ? 1 : 0;
      if (ca !== cb) return ca - cb;
      return (a.dish.sort_order ?? 0) - (b.dish.sort_order ?? 0);
    });
  }, [items, confirmed]);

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
      setItems((prev) => [...prev, { dish: dish as Dish, present, pairings: [] }]);
      setConfirmed((c) => ({ ...c, [dish.id]: false }));
    } catch {
      toast.error('Could not add a dish.');
    } finally {
      setAdding(false);
    }
  }

  function handleRemoved(dishId: string) {
    setItems((prev) => prev.filter((r) => r.dish.id !== dishId));
    setConfirmed((c) => {
      const next = { ...c };
      delete next[dishId];
      return next;
    });
  }

  return (
    <div>
      {/* Pinned progress */}
      <div className="sticky top-0 z-20 -mx-6 mb-2 border-b border-line bg-cream/90 px-6 py-4 backdrop-blur">
        <div className="flex items-center justify-between">
          <p className="font-body text-bone">
            <span className="font-display text-2xl tracking-display">{confirmedCount}</span>
            <span className="text-bone-mid"> of {total} dishes confirmed</span>
          </p>
          <Button size="sm" disabled={!allConfirmed} onClick={onContinue}>
            Continue
          </Button>
        </div>
      </div>

      <div className="divide-y divide-line">
        {ordered.map((r) => (
          <DishCard
            key={r.dish.id}
            dish={r.dish}
            initialPresent={r.present}
            pairings={r.pairings}
            drinks={drinks}
            mode="review"
            onConfirmedChange={(id, isConfirmed) =>
              setConfirmed((c) => ({ ...c, [id]: isConfirmed }))
            }
            onRemoved={handleRemoved}
          />
        ))}
      </div>

      <div className="mt-6 flex items-center justify-between">
        <button
          type="button"
          onClick={addDish}
          disabled={adding}
          className="font-mono text-xs uppercase tracking-eyebrow text-bone-soft hover:text-bone disabled:opacity-50"
        >
          + Add a dish
        </button>
        {!allConfirmed && (
          <p className="font-body text-sm text-bone-mid">
            Confirm every dish to go live.
          </p>
        )}
      </div>
    </div>
  );
}
