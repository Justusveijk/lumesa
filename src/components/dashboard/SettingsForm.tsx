'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { CUISINES, TAG_MATERIALS, type TagMaterial } from '@/lib/constants';
import type { Restaurant } from '@/types/db';

export function SettingsForm({
  restaurant,
  pilotUntil,
}: {
  restaurant: Restaurant;
  pilotUntil: string;
}) {
  const [name, setName] = useState(restaurant.name);
  const [address, setAddress] = useState(restaurant.address ?? '');
  const [city, setCity] = useState(restaurant.city ?? '');
  const [cuisine, setCuisine] = useState(restaurant.cuisine ?? 'European');
  const [tableCount, setTableCount] = useState(
    restaurant.table_count != null ? String(restaurant.table_count) : ''
  );
  const [slug, setSlug] = useState(restaurant.slug);
  const [material, setMaterial] = useState<TagMaterial>(restaurant.tag_material ?? 'steel');
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);

  const slugChanged = slug !== restaurant.slug;

  async function save() {
    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: restaurant.id,
          name,
          address: address || null,
          city: city || null,
          cuisine,
          table_count: tableCount ? Number(tableCount) : null,
          tag_material: material,
          slug,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success('Saved.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  }

  async function reorder() {
    setReordering(true);
    try {
      const res = await fetch('/api/tag-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ material, quantity: tableCount ? Number(tableCount) : undefined }),
      });
      if (!res.ok) throw new Error();
      toast.success('Tag order placed. We will be in touch.');
    } catch {
      toast.error('Could not place the order.');
    } finally {
      setReordering(false);
    }
  }

  const field =
    'w-full rounded-md border border-line bg-cream-light px-4 py-3 font-body text-bone placeholder:text-bone-mid/60 focus:border-terracotta transition-colors';

  return (
    <div className="space-y-12">
      <section className="space-y-4">
        <h2 className="font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">
          Restaurant
        </h2>
        <input value={name} onChange={(e) => setName(e.target.value)} className={field} aria-label="Name" />
        <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Address" className={field} aria-label="Address" />
        <div className="grid grid-cols-2 gap-4">
          <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className={field} aria-label="City" />
          <input
            value={tableCount}
            onChange={(e) => setTableCount(e.target.value.replace(/[^0-9]/g, ''))}
            inputMode="numeric"
            placeholder="Tables"
            className={field}
            aria-label="Number of tables"
          />
        </div>
        <select value={cuisine} onChange={(e) => setCuisine(e.target.value)} className={field} aria-label="Cuisine">
          {CUISINES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </section>

      <section className="space-y-3">
        <h2 className="font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">
          Web address
        </h2>
        <div className="flex items-center rounded-md border border-line bg-cream-light px-4 py-3">
          <span className="font-mono text-sm text-bone-mid">mesa.numinalabs.app/r/</span>
          <input
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase())}
            className="flex-1 bg-transparent font-mono text-sm text-bone focus:outline-none"
            aria-label="Web address"
          />
        </div>
        {slugChanged && (
          <p className="font-body text-sm text-terracotta">
            Changing this breaks the link on tags already on your tables. Only change it if
            you must.
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">
          Tags
        </h2>
        <div className="grid grid-cols-3 gap-3">
          {TAG_MATERIALS.map((m) => (
            <button
              key={m.key}
              type="button"
              aria-pressed={material === m.key}
              onClick={() => setMaterial(m.key)}
              className={`rounded-md border px-3 py-3 text-left font-body text-sm transition-colors ${
                material === m.key ? 'border-terracotta bg-terracotta/5 text-bone' : 'border-line text-bone-soft hover:border-bone-soft'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={reorder}
          disabled={reordering}
          className="font-mono text-[10px] uppercase tracking-eyebrow text-bone-soft hover:text-bone disabled:opacity-50"
        >
          {reordering ? 'Placing…' : 'Reorder tags'}
        </button>
      </section>

      <div className="flex items-center justify-between border-t border-line pt-6">
        <p className="font-body text-sm text-bone-mid">Your pilot runs until {pilotUntil}.</p>
        <Button onClick={save} disabled={saving}>
          {saving ? 'Saving…' : 'Save changes'}
        </Button>
      </div>

      <form action="/api/auth/signout" method="post" className="border-t border-line pt-6">
        <button
          type="submit"
          className="font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid hover:text-terracotta"
        >
          Sign out
        </button>
      </form>
    </div>
  );
}
