'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { TAG_MATERIALS } from '@/lib/constants';
import type { Restaurant } from '@/types/db';

interface StepGoLiveProps {
  restaurant: Restaurant;
  dishCount: number;
  confirmedCount: number;
}

export function StepGoLive({ restaurant, dishCount, confirmedCount }: StepGoLiveProps) {
  const [live, setLive] = useState<{ liveUrl: string } | null>(null);
  const [going, setGoing] = useState(false);
  const [copied, setCopied] = useState(false);

  const allConfirmed = dishCount > 0 && confirmedCount === dishCount;
  const materialLabel =
    TAG_MATERIALS.find((m) => m.key === restaurant.tag_material)?.label ?? 'Steel';
  const quantity = restaurant.table_count ?? 1;

  async function goLive() {
    setGoing(true);
    try {
      const res = await fetch('/api/onboarding/go-live', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: restaurant.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setLive({ liveUrl: data.liveUrl });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not go live.');
    } finally {
      setGoing(false);
    }
  }

  async function copy() {
    if (!live) return;
    await navigator.clipboard.writeText(live.liveUrl).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (live) {
    return (
      <div className="py-10 text-center">
        <p className="mb-3 font-mono text-xs uppercase tracking-eyebrow text-bone-mid">
          You are live
        </p>
        <h2 className="font-display text-4xl tracking-display text-bone">
          {restaurant.name} is <span className="italic text-terracotta">open</span>.
        </h2>
        <p className="mx-auto mt-4 max-w-md font-body text-bone-soft">
          Your tags are on the way. Place one on each table. Guests tap and MESA does
          the rest.
        </p>

        <div className="mx-auto mt-8 flex max-w-md items-center gap-2 rounded-md border border-line bg-cream-light px-4 py-3">
          <span className="flex-1 truncate text-left font-mono text-sm text-bone">
            {live.liveUrl}
          </span>
          <button
            type="button"
            onClick={copy}
            className="rounded-full bg-terracotta px-4 py-1.5 font-body text-sm text-cream hover:bg-terracotta-deep"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        <a
          href="/dashboard"
          className="mt-8 inline-block font-mono text-xs uppercase tracking-eyebrow text-bone-soft hover:text-bone"
        >
          Go to your dashboard →
        </a>
      </div>
    );
  }

  return (
    <div>
      <h2 className="font-display text-3xl tracking-display text-bone">
        Ready to go <span className="italic text-terracotta">live</span>.
      </h2>
      <p className="mt-2 font-body text-bone-soft">
        One last look. When you press the button your menu is live and your tags are
        ordered.
      </p>

      <dl className="mt-8 divide-y divide-line border-y border-line">
        <div className="flex items-center justify-between py-4">
          <dt className="font-body text-bone-soft">Dishes on the menu</dt>
          <dd className="font-display text-xl text-bone">{dishCount}</dd>
        </div>
        <div className="flex items-center justify-between py-4">
          <dt className="font-body text-bone-soft">Allergen sign-offs</dt>
          <dd className="font-display text-xl text-bone">
            {confirmedCount} of {dishCount}
          </dd>
        </div>
        <div className="flex items-center justify-between py-4">
          <dt className="font-body text-bone-soft">Tag order</dt>
          <dd className="font-display text-xl text-bone">
            {quantity} × {materialLabel}
          </dd>
        </div>
      </dl>

      {!allConfirmed && (
        <p className="mt-4 font-body text-sm text-terracotta">
          Every dish needs allergen sign-off before you can go live.
        </p>
      )}

      <Button
        size="lg"
        className="mt-8 w-full"
        disabled={!allConfirmed || going}
        onClick={goLive}
      >
        {going ? 'Going live…' : 'Go live'}
      </Button>
    </div>
  );
}
