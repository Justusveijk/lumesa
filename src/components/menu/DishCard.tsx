'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { AllergenGrid } from './AllergenGrid';
import { FlavourChips } from './FlavourChips';
import { PairingEditor, type DrinkOption, type PairingItem } from './PairingEditor';
import { DISH_CATEGORIES, type Allergen, type FlavourTags } from '@/lib/constants';
import type { Dish } from '@/types/db';

interface DishCardProps {
  dish: Dish;
  initialPresent: Partial<Record<Allergen, boolean>>;
  pairings: PairingItem[];
  drinks: DrinkOption[];
  mode: 'review' | 'menu';
  onConfirmedChange?: (dishId: string, confirmed: boolean) => void;
  onRemoved?: (dishId: string) => void;
}

// Shared editable dish card used by the onboarding review (spec §9) and the
// dashboard Menu tab (spec §11). Inline-edits persist via /api/dishes/[id].
export function DishCard({
  dish,
  initialPresent,
  pairings,
  drinks,
  mode,
  onConfirmedChange,
  onRemoved,
}: DishCardProps) {
  const [name, setName] = useState(dish.name);
  const [description, setDescription] = useState(dish.description ?? '');
  const [price, setPrice] = useState(dish.price != null ? String(dish.price) : '');
  const [category, setCategory] = useState(dish.category);
  const [flavour, setFlavour] = useState<FlavourTags>(dish.flavour_tags ?? {});
  const [isActive, setIsActive] = useState(dish.is_active);
  const [confirmed, setConfirmed] = useState(dish.allergens_confirmed);
  const [expanded, setExpanded] = useState(!dish.allergens_confirmed);

  async function patch(body: Record<string, unknown>) {
    const res = await fetch(`/api/dishes/${dish.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) toast.error('Could not save the change.');
  }

  function handleConfirmedChange(next: boolean) {
    setConfirmed(next);
    if (next) setExpanded(false);
    onConfirmedChange?.(dish.id, next);
  }

  async function toggleActive() {
    const next = !isActive;
    setIsActive(next);
    await patch({ is_active: next });
  }

  async function remove() {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
    const res = await fetch(`/api/dishes/${dish.id}`, { method: 'DELETE' });
    if (!res.ok) return toast.error('Could not delete the dish.');
    onRemoved?.(dish.id);
  }

  // Collapsed quiet row for a confirmed dish in review mode (spec §9).
  if (mode === 'review' && confirmed && !expanded) {
    return (
      <div className="flex items-center justify-between py-4">
        <span className="flex items-center gap-3 font-body text-bone">
          <span className="text-terracotta">✓</span>
          {name || 'Untitled dish'}
        </span>
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="font-mono text-xs uppercase tracking-eyebrow text-bone-mid hover:text-bone"
        >
          Edit
        </button>
      </div>
    );
  }

  return (
    <div className="py-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => patch({ name })}
            placeholder="Dish name"
            className="w-full bg-transparent font-display text-2xl tracking-display text-bone placeholder:text-bone-mid/50 focus:outline-none"
            aria-label="Dish name"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onBlur={() => patch({ description: description || null })}
            rows={2}
            placeholder="Describe the dish…"
            className="w-full resize-none bg-transparent font-body text-bone-soft placeholder:text-bone-mid/60 focus:outline-none"
            aria-label="Dish description"
          />
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-1 font-body text-bone">
            <span className="text-bone-mid">€</span>
            <input
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              onBlur={() => patch({ price: price ? Number(price) : null })}
              inputMode="decimal"
              placeholder="0.00"
              className="w-16 bg-transparent text-right focus:outline-none"
              aria-label="Price"
            />
          </div>
          <select
            value={category}
            onChange={(e) => {
              const c = e.target.value as typeof category;
              setCategory(c);
              patch({ category: c });
            }}
            className="rounded-md border border-line bg-cream-light px-2 py-1 font-mono text-[11px] uppercase tracking-eyebrow text-bone-soft"
            aria-label="Category"
          >
            {DISH_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          {dish.parse_confidence === 'low' && (
            <span className="font-mono text-[10px] uppercase tracking-eyebrow text-terracotta">
              low confidence
            </span>
          )}
        </div>
      </div>

      <div className="mt-5">
        <FlavourChips
          value={flavour}
          onChange={(next) => {
            setFlavour(next);
            patch({ flavour_tags: next });
          }}
        />
      </div>

      <div className="mt-6 border-t border-line pt-5">
        <p className="mb-3 font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">
          Allergens
        </p>
        <AllergenGrid
          dishId={dish.id}
          aiAllergens={dish.ai_allergens ?? {}}
          initialPresent={initialPresent}
          initialConfirmed={confirmed}
          onConfirmedChange={handleConfirmedChange}
        />
      </div>

      <div className="mt-6 border-t border-line pt-5">
        <PairingEditor dishId={dish.id} initialPairings={pairings} drinks={drinks} />
      </div>

      {mode === 'review' && (
        <div className="mt-6 flex justify-end border-t border-line pt-4">
          <button
            type="button"
            onClick={remove}
            className="font-mono text-xs uppercase tracking-eyebrow text-bone-mid hover:text-terracotta"
          >
            Delete dish
          </button>
        </div>
      )}

      {mode === 'menu' && (
        <div className="mt-6 flex items-center gap-4 border-t border-line pt-4">
          <button
            type="button"
            onClick={toggleActive}
            className="font-mono text-xs uppercase tracking-eyebrow text-bone-soft hover:text-bone"
          >
            {isActive ? 'Eighty-six (hide)' : 'Bring back'}
          </button>
          <span
            className={`font-mono text-[10px] uppercase tracking-eyebrow ${
              isActive ? 'text-bone-mid' : 'text-terracotta'
            }`}
          >
            {isActive ? 'On the menu' : 'Hidden'}
          </span>
          <button
            type="button"
            onClick={remove}
            className="ml-auto font-mono text-xs uppercase tracking-eyebrow text-bone-mid hover:text-terracotta"
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
}
