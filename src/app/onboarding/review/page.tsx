'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Wordmark } from '@/components/brand/Wordmark';
import { Button } from '@/components/ui/Button';
import type { Dish } from '@/types/db';

const CATEGORIES = [
  'starter', 'main', 'dessert', 'side',
  'drink_wine', 'drink_cocktail', 'drink_beer', 'drink_nonalc', 'other',
];

const HUNGER_FITS = ['light', 'medium', 'hungry'];

export default function ReviewPage() {
  const router = useRouter();
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [slug, setSlug] = useState('');
  const [restaurantId, setRestaurantId] = useState('');

  useEffect(() => {
    const stored = sessionStorage.getItem('mesa_onboarding');
    if (stored) {
      const data = JSON.parse(stored);
      setDishes(data.dishes || []);
      setSlug(data.slug || '');
      setRestaurantId(data.restaurantId || '');
    }
  }, []);

  function updateDish(index: number, field: string, value: unknown) {
    const updated = [...dishes];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (updated[index] as any)[field] = value;
    setDishes(updated);
  }

  function handleConfirm() {
    sessionStorage.setItem('mesa_onboarding', JSON.stringify({
      restaurantId,
      slug,
      dishes,
    }));
    router.push('/onboarding/preview');
  }

  if (dishes.length === 0) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <p className="font-body text-bone-soft">No dishes found. Go back and upload a menu.</p>
      </div>
    );
  }

  return (
    <div className="min-h-dvh px-6 py-12">
      <div className="max-w-3xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
          className="text-center mb-10"
        >
          <Wordmark size="sm" className="mb-6" />
          <h1 className="font-display font-normal text-3xl tracking-display text-bone mb-2">
            Here is what we found.
          </h1>
          <p className="font-body text-bone-soft">
            Review and edit your dishes. Click any field to change it.
          </p>
        </motion.div>

        <div className="space-y-4">
          {dishes.map((dish, i) => (
            <motion.div
              key={dish.id || i}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: i * 0.05, ease: [0.2, 0.8, 0.2, 1] }}
              className="bg-cream-light border border-line rounded-xl p-5"
            >
              <div className="flex items-start gap-4 mb-3">
                <input
                  type="text"
                  value={dish.name}
                  onChange={(e) => updateDish(i, 'name', e.target.value)}
                  className="font-display text-xl tracking-display text-bone bg-transparent border-b border-transparent hover:border-line focus:border-terracotta focus:outline-none flex-1 pb-0.5"
                />
                <input
                  type="number"
                  step="0.01"
                  value={dish.price || ''}
                  onChange={(e) => updateDish(i, 'price', parseFloat(e.target.value) || null)}
                  placeholder="Price"
                  className="font-body text-bone-mid bg-transparent border-b border-transparent hover:border-line focus:border-terracotta focus:outline-none w-20 text-right pb-0.5"
                />
              </div>

              <div className="flex flex-wrap gap-2 mb-3">
                <select
                  value={dish.category}
                  onChange={(e) => updateDish(i, 'category', e.target.value)}
                  className="font-body text-sm bg-cream border border-line rounded-lg px-2 py-1 text-bone-soft"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat.replace('_', ' ')}
                    </option>
                  ))}
                </select>

                <select
                  value={dish.hunger_fit}
                  onChange={(e) => updateDish(i, 'hunger_fit', e.target.value)}
                  className="font-body text-sm bg-cream border border-line rounded-lg px-2 py-1 text-bone-soft"
                >
                  {HUNGER_FITS.map((fit) => (
                    <option key={fit} value={fit}>{fit}</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(dish.flavor_tags || []).map((tag: string) => (
                  <span
                    key={tag}
                    className="font-body text-xs bg-terracotta/10 text-terracotta-deep px-2 py-0.5 rounded-full"
                  >
                    {tag}
                  </span>
                ))}
                {(dish.ingredients || []).map((ing: string) => (
                  <span
                    key={ing}
                    className="font-body text-xs bg-bone/5 text-bone-mid px-2 py-0.5 rounded-full"
                  >
                    {ing}
                  </span>
                ))}
              </div>
            </motion.div>
          ))}
        </div>

        <div className="mt-8 text-center">
          <Button size="lg" onClick={handleConfirm}>
            Confirm and continue
          </Button>
        </div>
      </div>
    </div>
  );
}
