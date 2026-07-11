'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';

export interface DrinkOption {
  id: string;
  name: string;
}
export interface PairingItem {
  id: string;
  drink_dish_id: string;
  note: string | null;
}

interface PairingEditorProps {
  dishId: string;
  initialPairings: PairingItem[];
  drinks: DrinkOption[]; // the restaurant's own drinks to search over
}

// Pairings per dish (spec §9): AI suggestions removable, addable via search over
// the restaurant's own drinks.
export function PairingEditor({ dishId, initialPairings, drinks }: PairingEditorProps) {
  const [pairings, setPairings] = useState<PairingItem[]>(initialPairings);
  const [query, setQuery] = useState('');
  const drinkName = useMemo(
    () => new Map(drinks.map((d) => [d.id, d.name])),
    [drinks]
  );

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const taken = new Set(pairings.map((p) => p.drink_dish_id));
    return drinks
      .filter((d) => d.id !== dishId && !taken.has(d.id) && d.name.toLowerCase().includes(q))
      .slice(0, 5);
  }, [query, drinks, pairings, dishId]);

  async function add(drink: DrinkOption) {
    setQuery('');
    const res = await fetch('/api/pairings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dish_id: dishId, drink_dish_id: drink.id }),
    });
    if (!res.ok) return toast.error('Could not add the pairing.');
    const { pairing } = await res.json();
    setPairings((p) => [...p, pairing]);
  }

  async function remove(id: string) {
    setPairings((p) => p.filter((x) => x.id !== id));
    await fetch(`/api/pairings/${id}`, { method: 'DELETE' }).catch(() => undefined);
  }

  return (
    <div>
      <p className="mb-2 font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">
        Pairs with
      </p>
      <div className="flex flex-wrap gap-2">
        {pairings.length === 0 && (
          <span className="font-body text-sm text-bone-mid">No pairing yet.</span>
        )}
        {pairings.map((p) => (
          <span
            key={p.id}
            className="inline-flex items-center gap-2 rounded-full border border-line bg-cream-light px-3 py-1 font-body text-sm text-bone"
          >
            {drinkName.get(p.drink_dish_id) ?? 'Drink'}
            <button
              type="button"
              aria-label="Remove pairing"
              onClick={() => remove(p.id)}
              className="text-bone-mid hover:text-terracotta"
            >
              ×
            </button>
          </span>
        ))}
      </div>

      <div className="relative mt-2 max-w-xs">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Add a drink pairing…"
          className="w-full rounded-md border border-line bg-cream-light px-3 py-1.5 font-body text-sm text-bone placeholder:text-bone-mid/60 focus:border-terracotta"
        />
        {matches.length > 0 && (
          <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-md border border-line bg-cream-light shadow-sm">
            {matches.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => add(d)}
                  className="block w-full px-3 py-2 text-left font-body text-sm text-bone hover:bg-clay/40"
                >
                  {d.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
