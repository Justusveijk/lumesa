'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Wordmark } from '@/components/brand/Wordmark';
import { StepRestaurant } from './StepRestaurant';
import { StepMenu } from './StepMenu';
import { StepReview } from './StepReview';
import { StepGoLive } from './StepGoLive';
import type { DrinkOption, PairingItem } from '@/components/menu/PairingEditor';
import type { Allergen } from '@/lib/constants';
import type { Dish, Restaurant } from '@/types/db';

export interface ReviewDish {
  dish: Dish;
  present: Partial<Record<Allergen, boolean>>;
  pairings: PairingItem[];
}

interface OnboardingFlowProps {
  initialRestaurant: Restaurant | null;
  initialStep: number;
  reviewDishes: ReviewDish[];
  drinks: DrinkOption[];
}

const STEPS = [
  { n: 1, label: 'Restaurant' },
  { n: 2, label: 'Menu' },
  { n: 3, label: 'Review' },
  { n: 4, label: 'Go live' },
];

export function OnboardingFlow({
  initialRestaurant,
  initialStep,
  reviewDishes,
  drinks,
}: OnboardingFlowProps) {
  const router = useRouter();
  const restaurant = initialRestaurant;
  const [step, setStep] = useState(Math.min(Math.max(initialStep, 1), 4));

  // Server snapshot counts (from the last load / router.refresh()).
  const serverDishCount = reviewDishes.length;
  const serverConfirmedCount = reviewDishes.filter((r) => r.dish.allergens_confirmed).length;

  // Live counts reported by the review screen, so the step indicator and the
  // Go-Live summary reflect the same confirmations the chef just made rather
  // than a stale server snapshot (Fix Pack 3 §5, Bug B).
  const [liveCounts, setLiveCounts] = useState<{
    dishCount: number;
    confirmedCount: number;
  } | null>(null);
  const dishCount = liveCounts?.dishCount ?? serverDishCount;
  const confirmedCount = liveCounts?.confirmedCount ?? serverConfirmedCount;

  async function persistStep(n: number) {
    if (!restaurant) return;
    await fetch('/api/onboarding/step', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: restaurant.id, step: n }),
    }).catch(() => undefined);
  }

  function goTo(n: number) {
    // Only allow steps we have the data for.
    if (n >= 2 && !restaurant) return;
    if (n >= 3 && dishCount === 0) return;
    setStep(n);
    void persistStep(n);
  }

  return (
    <div className="min-h-dvh px-6 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="mb-10 flex items-center justify-between">
          <Wordmark size="sm" />
          <a
            href="/api/auth/signout"
            className="font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid hover:text-bone"
          >
            Save & exit
          </a>
        </div>

        {/* Step indicator */}
        <div className="mb-10 flex flex-wrap gap-x-6 gap-y-2">
          {STEPS.map((s) => {
            const active = s.n === step;
            const reachable =
              s.n === 1 || (s.n >= 2 && !!restaurant && (s.n < 3 || dishCount > 0));
            return (
              <button
                key={s.n}
                type="button"
                disabled={!reachable}
                onClick={() => goTo(s.n)}
                className={`font-mono text-[11px] uppercase tracking-eyebrow transition-colors ${
                  active
                    ? 'text-terracotta'
                    : reachable
                      ? 'text-bone-mid hover:text-bone'
                      : 'text-bone-mid/40'
                }`}
              >
                {String(s.n).padStart(2, '0')} — {s.label}
              </button>
            );
          })}
        </div>

        {step === 1 && (
          <StepRestaurant
            restaurant={restaurant}
            onSaved={() => {
              setStep(2);
              router.refresh();
            }}
          />
        )}

        {step === 2 && restaurant && (
          <StepMenu
            restaurantId={restaurant.id}
            onParsed={async () => {
              await persistStep(3);
              setStep(3);
              router.refresh();
            }}
          />
        )}

        {step === 3 && restaurant && (
          <StepReview
            // Re-mount when the server data arrives after a parse (router.refresh
            // updates the prop, but StepReview seeds its state once) so freshly
            // parsed dishes always appear instead of a stale "0 of 0".
            key={`review-${reviewDishes.length}`}
            restaurantId={restaurant.id}
            reviewDishes={reviewDishes}
            drinks={drinks}
            onCounts={setLiveCounts}
            onContinue={async () => {
              await persistStep(4);
              setStep(4);
              router.refresh();
            }}
          />
        )}

        {step === 4 && restaurant && (
          <StepGoLive
            restaurant={restaurant}
            dishCount={dishCount}
            confirmedCount={confirmedCount}
          />
        )}
      </div>
    </div>
  );
}
