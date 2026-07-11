import { createClient } from '@/lib/supabase/server';
import { getUserAndRestaurant } from '@/lib/auth';
import { rangeStats, startOfToday } from '@/lib/reports';

export const dynamic = 'force-dynamic';

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="border-t border-line pt-5">
      <p className="font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">{label}</p>
      <p className="mt-2 font-display text-4xl tracking-display text-bone">{value}</p>
      {sub && <p className="mt-1 font-body text-sm text-bone-soft">{sub}</p>}
    </div>
  );
}

// Today tab (spec §11). Quiet Fraunces numbers, mono labels.
export default async function TodayPage() {
  const { restaurant } = await getUserAndRestaurant();
  if (!restaurant) return null;

  const supabase = await createClient();
  const stats = await rangeStats(supabase, restaurant.id, startOfToday());

  let topDishName: string | null = null;
  if (stats.topDishes[0]) {
    const { data } = await supabase
      .from('dishes')
      .select('name')
      .eq('id', stats.topDishes[0].dish_id)
      .maybeSingle();
    topDishName = data?.name ?? null;
  }

  if (stats.sessions === 0) {
    return (
      <div className="py-20 text-center">
        <h1 className="font-display text-3xl tracking-display text-bone">
          Your tables are <span className="italic text-terracotta">quiet</span>.
        </h1>
        <p className="mx-auto mt-3 max-w-sm font-body text-bone-soft">
          Sessions appear here as guests tap. Place a tag on each table and you are away.
        </p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="mb-8 font-display text-3xl tracking-display text-bone">Today</h1>
      <div className="grid gap-8 sm:grid-cols-2">
        <Stat label="Sessions today" value={String(stats.sessions)} />
        <Stat label="Recommendations served" value={String(stats.recsServed)} />
        <Stat
          label="Most recommended"
          value={topDishName ?? '—'}
          sub={stats.topDishes[0] ? `${stats.topDishes[0].count} times` : undefined}
        />
        <Stat
          label="Pairing rate"
          value={`${Math.round(stats.pairingRate * 100)}%`}
          sub="of recommendations included a drink"
        />
      </div>
    </div>
  );
}
