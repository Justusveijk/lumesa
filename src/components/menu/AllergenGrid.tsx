'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  EU_ALLERGENS,
  ALLERGEN_LABELS,
  type Allergen,
} from '@/lib/constants';
import type { AiAllergens } from '@/types/db';

interface AllergenGridProps {
  dishId: string;
  aiAllergens: AiAllergens;
  initialPresent: Partial<Record<Allergen, boolean>>;
  initialConfirmed: boolean;
  onConfirmedChange?: (confirmed: boolean) => void;
}

// The 14-allergen sign-off grid (spec §9, the NVWA audit trail). Presets to the
// AI suggestion; low-confidence allergens carry a terracotta "check this" flag
// and sort to the top until the dish is confirmed. Editing a confirmed dish
// voids the sign-off and re-requires confirmation.
export function AllergenGrid({
  dishId,
  aiAllergens,
  initialPresent,
  initialConfirmed,
  onConfirmedChange,
}: AllergenGridProps) {
  const [present, setPresent] = useState<Record<Allergen, boolean>>(() => {
    const base = {} as Record<Allergen, boolean>;
    for (const a of EU_ALLERGENS) base[a] = initialPresent[a] ?? false;
    return base;
  });
  const [confirmed, setConfirmed] = useState(initialConfirmed);
  const [saving, setSaving] = useState(false);

  // Low-confidence flags float to the top while unconfirmed so they demand
  // attention. Once confirmed, keep the natural order.
  const ordered = useMemo(() => {
    const list = [...EU_ALLERGENS];
    if (confirmed) return list;
    return list.sort((a, b) => {
      const la = aiAllergens[a]?.confidence === 'low' ? 0 : 1;
      const lb = aiAllergens[b]?.confidence === 'low' ? 0 : 1;
      return la - lb;
    });
  }, [aiAllergens, confirmed]);

  async function setConfirmedState(next: boolean) {
    setConfirmed(next);
    onConfirmedChange?.(next);
  }

  async function toggle(allergen: Allergen) {
    setPresent((p) => ({ ...p, [allergen]: !p[allergen] }));
    // Editing after confirmation voids the sign-off (spec §9). We delete the
    // confirmation rows so "confirmed" (derived from row existence) becomes
    // false consistently everywhere — recommend, go-live and the UI.
    if (confirmed) {
      await setConfirmedState(false);
      await fetch(`/api/dishes/${dishId}/confirm`, { method: 'DELETE' }).catch(
        () => undefined
      );
    }
  }

  async function confirm() {
    setSaving(true);
    try {
      const res = await fetch(`/api/dishes/${dishId}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ present }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Save failed');
      await setConfirmedState(true);
      toast.success('Dish confirmed.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save the sign-off.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1">
        {ordered.map((allergen) => {
          const low = !confirmed && aiAllergens[allergen]?.confidence === 'low';
          const on = present[allergen];
          return (
            <button
              key={allergen}
              type="button"
              role="switch"
              aria-checked={on}
              onClick={() => toggle(allergen)}
              className="flex items-center gap-2 py-2 text-left group"
            >
              <span
                className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                  on
                    ? 'bg-terracotta border-terracotta'
                    : 'border-line-strong group-hover:border-bone-soft'
                }`}
              >
                {on && (
                  <span className="h-1.5 w-1.5 rounded-full bg-cream" aria-hidden />
                )}
              </span>
              <span
                className={`font-body text-sm ${
                  on ? 'text-bone' : 'text-bone-mid'
                }`}
              >
                {ALLERGEN_LABELS[allergen]}
              </span>
              {low && (
                <span
                  className="ml-auto flex items-center gap-1 font-mono text-[10px] uppercase tracking-eyebrow text-terracotta"
                  title="The AI was unsure. Please check."
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-terracotta" />
                  check
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex items-center gap-3">
        {confirmed ? (
          <span className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-eyebrow text-bone-soft">
            <span className="text-terracotta">✓</span> Confirmed
          </span>
        ) : (
          <button
            type="button"
            onClick={confirm}
            disabled={saving}
            className="rounded-full bg-terracotta px-5 py-2 font-body text-sm font-medium text-cream transition-colors hover:bg-terracotta-deep disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Confirm'}
          </button>
        )}
      </div>
    </div>
  );
}
