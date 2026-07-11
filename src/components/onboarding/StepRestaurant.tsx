'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Surface } from '@/components/brand/Surface';
import { MaterialSwatch } from '@/components/brand/MaterialSwatch';
import { CUISINES, TAG_MATERIALS, type TagMaterial } from '@/lib/constants';
import type { Restaurant } from '@/types/db';

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
}

interface StepRestaurantProps {
  restaurant: Restaurant | null;
  onSaved: (r: { id: string; slug: string }) => void;
}

export function StepRestaurant({ restaurant, onSaved }: StepRestaurantProps) {
  const [name, setName] = useState(restaurant?.name ?? '');
  const [address, setAddress] = useState(restaurant?.address ?? '');
  const [city, setCity] = useState(restaurant?.city ?? 'Amsterdam');
  const [cuisine, setCuisine] = useState(restaurant?.cuisine ?? 'European');
  const [tableCount, setTableCount] = useState(
    restaurant?.table_count != null ? String(restaurant.table_count) : ''
  );
  const [material, setMaterial] = useState<TagMaterial>(restaurant?.tag_material ?? 'steel');
  const [slugManual, setSlugManual] = useState(restaurant?.slug ?? '');
  const [slugEdited, setSlugEdited] = useState(Boolean(restaurant?.slug));
  const [slugState, setSlugState] = useState<'idle' | 'checking' | 'ok' | 'taken' | 'invalid'>('idle');
  const [saving, setSaving] = useState(false);

  // Slug is derived from the name until the chef edits it directly (no effect).
  const slug = slugEdited ? slugManual : slugify(name);

  // Live uniqueness check (debounced). Debounced async validation reacting to
  // input is a legitimate effect; the state writes below are intentional.
  const checkRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!slug) return setSlugState('idle');
    if (!/^[a-z0-9-]{2,60}$/.test(slug)) return setSlugState('invalid');
    setSlugState('checking');
    if (checkRef.current) clearTimeout(checkRef.current);
    checkRef.current = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ slug });
        if (restaurant?.id) params.set('id', restaurant.id);
        const res = await fetch(`/api/onboarding/slug-check?${params}`);
        const { available } = await res.json();
        setSlugState(available ? 'ok' : 'taken');
      } catch {
        setSlugState('idle');
      }
    }, 400);
    return () => {
      if (checkRef.current) clearTimeout(checkRef.current);
    };
  }, [slug, restaurant?.id]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const canSubmit = useMemo(
    () => name.trim().length > 0 && (slugState === 'ok' || (restaurant?.slug === slug && slug)),
    [name, slugState, restaurant?.slug, slug]
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/onboarding/restaurant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: restaurant?.id,
          name,
          address: address || null,
          city: city || null,
          cuisine: cuisine || null,
          table_count: tableCount ? Number(tableCount) : null,
          tag_material: material,
          slug,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onSaved({ id: data.id, slug: data.slug });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save. Try again.');
    } finally {
      setSaving(false);
    }
  }

  const field =
    'w-full rounded-md border border-line bg-cream-light px-4 py-3 font-body text-bone placeholder:text-bone-mid/60 focus:border-terracotta transition-colors';

  return (
    <div>
      <h2 className="mb-6 font-display text-3xl tracking-display text-bone">
        Where do we <span className="italic text-terracotta">find</span> you?
      </h2>
      <Surface className="p-6">
        <form onSubmit={submit} className="space-y-5">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="Restaurant name"
            className={field}
            aria-label="Restaurant name"
          />

      <div>
        <div className="flex items-center rounded-md border border-line bg-cream-light px-4 py-3">
          <span className="font-mono text-sm text-bone-mid">mesa.numinalabs.app/r/</span>
          <input
            value={slug}
            onChange={(e) => {
              setSlugEdited(true);
              setSlugManual(e.target.value.toLowerCase());
            }}
            placeholder="your-name"
            className="flex-1 bg-transparent font-mono text-sm text-bone focus:outline-none"
            aria-label="Web address"
          />
        </div>
        <p className="mt-2 font-mono text-[10px] uppercase tracking-eyebrow">
          {slugState === 'checking' && <span className="text-bone-mid">Checking…</span>}
          {slugState === 'ok' && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-cream px-2.5 py-1 text-terracotta">
              <span className="h-1.5 w-1.5 rounded-full bg-terracotta" aria-hidden />
              Available
            </span>
          )}
          {slugState === 'taken' && <span className="text-terracotta">Taken, try another</span>}
          {slugState === 'invalid' && (
            <span className="text-terracotta">Lowercase, numbers and hyphens</span>
          )}
        </p>
      </div>

      <input
        value={address}
        onChange={(e) => setAddress(e.target.value)}
        placeholder="Address"
        className={field}
        aria-label="Address"
      />

      <div className="grid grid-cols-2 gap-4">
        <input
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="City"
          className={field}
          aria-label="City"
        />
        <input
          value={tableCount}
          onChange={(e) => setTableCount(e.target.value.replace(/[^0-9]/g, ''))}
          inputMode="numeric"
          placeholder="Number of tables"
          className={field}
          aria-label="Number of tables"
        />
      </div>

      <select
        value={cuisine}
        onChange={(e) => setCuisine(e.target.value)}
        className={field}
        aria-label="Cuisine"
      >
        {CUISINES.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>

      <div>
        <p className="mb-3 font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">
          Tag material
        </p>
        <div className="grid grid-cols-3 gap-3">
          {TAG_MATERIALS.map((m) => (
            <button
              key={m.key}
              type="button"
              aria-pressed={material === m.key}
              onClick={() => setMaterial(m.key)}
              className={`flex flex-col items-start gap-3 rounded-md border px-4 py-4 text-left transition-colors ${
                material === m.key
                  ? 'border-terracotta bg-terracotta/5'
                  : 'border-line hover:border-bone-soft'
              }`}
            >
              <MaterialSwatch material={m.key} size={36} />
              <span className="font-body text-sm text-bone">{m.label}</span>
            </button>
          ))}
        </div>
      </div>

          <Button type="submit" size="lg" className="w-full" disabled={!canSubmit || saving}>
            {saving ? 'Saving…' : 'Continue to menu'}
          </Button>
        </form>
      </Surface>
    </div>
  );
}
