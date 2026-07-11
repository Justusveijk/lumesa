'use client';

import { DISH_CATEGORIES, type DishCategory } from '@/lib/constants';
import type { MenuItem } from './DinerFlow';

const CATEGORY_LABELS: Record<DishCategory, string> = {
  starter: 'Starters',
  main: 'Mains',
  side: 'Sides',
  dessert: 'Desserts',
  snack: 'Snacks',
  drink: 'Drinks',
};

// The full-menu escape hatch, available on every diner screen (spec §10).
export function FullMenu({ menu, onClose }: { menu: MenuItem[]; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-cream">
      <div className="mx-auto max-w-lg px-6 py-8">
        <div className="mb-8 flex items-center justify-between">
          <h2 className="font-display text-2xl tracking-display text-bone">The full menu</h2>
          <button
            type="button"
            onClick={onClose}
            className="font-mono text-xs uppercase tracking-eyebrow text-bone-mid hover:text-bone"
          >
            Close
          </button>
        </div>

        {DISH_CATEGORIES.map((cat) => {
          const items = menu.filter((m) => m.category === cat);
          if (items.length === 0) return null;
          return (
            <section key={cat} className="mb-8">
              <h3 className="mb-3 font-mono text-[10px] uppercase tracking-eyebrow text-terracotta">
                {CATEGORY_LABELS[cat]}
              </h3>
              <ul className="divide-y divide-line">
                {items.map((item) => (
                  <li key={item.id} className="py-3">
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="font-body text-bone">{item.name}</span>
                      {item.price != null && (
                        <span className="shrink-0 font-body text-sm tabular-nums text-bone-mid">
                          €{item.price.toFixed(2)}
                        </span>
                      )}
                    </div>
                    {item.description && (
                      <p className="mt-1 font-body text-sm text-bone-soft">{item.description}</p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
