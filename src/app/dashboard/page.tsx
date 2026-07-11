import { createClient } from '@/lib/supabase/server';
import { getUserAndRestaurant } from '@/lib/auth';
import { rangeStats, startOfToday } from '@/lib/reports';
import { DarkStatCard, type DarkStatRow } from '@/components/brand/DarkStatCard';
import { Chip } from '@/components/brand/Chip';
import { ALLERGEN_LABELS, type Allergen } from '@/lib/constants';

export const dynamic = 'force-dynamic';

// Today tab (spec §11) in the v6 MESAi dark-card treatment on the cream page.
export default async function TodayPage() {
  const { restaurant } = await getUserAndRestaurant();
  if (!restaurant) return null;

  const supabase = await createClient();
  const stats = await rangeStats(supabase, restaurant.id, startOfToday());

  // Chef-confirmed trust signal (all-time on the live menu).
  const { data: dishRows } = await supabase
    .from('dishes')
    .select('allergens_confirmed')
    .eq('restaurant_id', restaurant.id)
    .eq('is_active', true);
  const totalDishes = dishRows?.length ?? 0;
  const confirmedDishes = (dishRows ?? []).filter((d) => d.allergens_confirmed).length;

  if (stats.sessions === 0) {
    return (
      <div className="py-20 text-center">
        <h1 className="font-display text-3xl tracking-display text-bone">
          Your tables are <span className="italic text-terracotta">quiet</span>.
        </h1>
        <p className="mx-auto mt-3 max-w-sm font-body text-bone-soft">
          Sessions appear here as guests tap. Place a tag on each table and you are away.
        </p>
        {totalDishes > 0 && (
          <div className="mt-8 flex justify-center">
            <Chip>
              {confirmedDishes} of {totalDishes} dishes chef-confirmed
            </Chip>
          </div>
        )}
      </div>
    );
  }

  let topDishName: string | null = null;
  if (stats.topDishes[0]) {
    const { data } = await supabase
      .from('dishes')
      .select('name')
      .eq('id', stats.topDishes[0].dish_id)
      .maybeSingle();
    topDishName = data?.name ?? null;
  }

  const rows: DarkStatRow[] = [
    { label: 'Most recommended', value: topDishName ?? '—' },
    { label: 'Pairing uptake', value: `${Math.round(stats.pairingRate * 100)}%` },
    { label: 'Sessions today', value: String(stats.sessions) },
  ];
  if (stats.allergenDemand[0]) {
    rows.push({
      label: 'Most avoided',
      value: ALLERGEN_LABELS[stats.allergenDemand[0].key as Allergen] ?? stats.allergenDemand[0].key,
    });
  }

  return (
    <div>
      <h1 className="mb-8 font-display text-3xl tracking-display text-bone">Today</h1>
      <div className="relative max-w-md">
        <DarkStatCard
          label={`Today — ${restaurant.name}`}
          value={String(stats.recsServed)}
          sub="recommendations served"
          rows={rows}
        />
        {totalDishes > 0 && (
          <div className="mt-5 flex">
            <Chip float rotate={-1}>
              {confirmedDishes} of {totalDishes} dishes chef-confirmed
            </Chip>
          </div>
        )}
      </div>
    </div>
  );
}
