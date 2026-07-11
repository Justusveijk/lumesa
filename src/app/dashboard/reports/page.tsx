import { createClient } from '@/lib/supabase/server';
import { getUserAndRestaurant } from '@/lib/auth';
import { rangeStats, monthRange } from '@/lib/reports';
import { ALLERGEN_LABELS, DIET_LABELS, type Allergen, type DietFlag } from '@/lib/constants';

export const dynamic = 'force-dynamic';

function Delta({ now, prev }: { now: number; prev: number }) {
  if (prev === 0) return <span className="text-bone-mid">new</span>;
  const pct = Math.round(((now - prev) / prev) * 100);
  const up = pct >= 0;
  return (
    <span className={up ? 'text-terracotta' : 'text-bone-mid'}>
      {up ? '+' : ''}
      {pct}% vs last month
    </span>
  );
}

// Reports tab (spec §11). Server-computed on request, no cron.
export default async function ReportsPage() {
  const { restaurant } = await getUserAndRestaurant();
  if (!restaurant) return null;

  const supabase = await createClient();
  const thisM = monthRange(0);
  const lastM = monthRange(-1);

  const [now, prev] = await Promise.all([
    rangeStats(supabase, restaurant.id, thisM.from, thisM.to),
    rangeStats(supabase, restaurant.id, lastM.from, lastM.to),
  ]);

  // Resolve top 5 dish names.
  const topIds = now.topDishes.slice(0, 5).map((d) => d.dish_id);
  const nameById = new Map<string, string>();
  if (topIds.length > 0) {
    const { data } = await supabase.from('dishes').select('id, name').in('id', topIds);
    (data ?? []).forEach((d) => nameById.set(d.id, d.name));
  }

  return (
    <div className="space-y-12">
      <h1 className="font-display text-3xl tracking-display text-bone">Reports</h1>

      <div className="grid gap-8 sm:grid-cols-2">
        <div className="border-t border-line pt-5">
          <p className="font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">
            Sessions this month
          </p>
          <p className="mt-2 font-display text-4xl tracking-display text-bone">{now.sessions}</p>
          <p className="mt-1 font-body text-sm">
            <Delta now={now.sessions} prev={prev.sessions} />
          </p>
        </div>
        <div className="border-t border-line pt-5">
          <p className="font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">
            Pairing attach
          </p>
          <p className="mt-2 font-display text-4xl tracking-display text-bone">
            {Math.round(now.pairingRate * 100)}%
          </p>
          <p className="mt-1 font-body text-sm text-bone-soft">
            of recommendations included a drink
          </p>
        </div>
      </div>

      <section>
        <h2 className="mb-4 font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">
          Top 5 dishes
        </h2>
        {now.topDishes.length === 0 ? (
          <p className="font-body text-bone-soft">No recommendations yet this month.</p>
        ) : (
          <ol className="divide-y divide-line">
            {now.topDishes.slice(0, 5).map((d, i) => (
              <li key={d.dish_id} className="flex items-center justify-between py-3">
                <span className="font-body text-bone">
                  <span className="mr-3 font-mono text-xs text-bone-mid">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  {nameById.get(d.dish_id) ?? 'Dish'}
                </span>
                <span className="font-body text-sm text-bone-mid">{d.count}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section>
        <h2 className="mb-4 font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">
          Dietary demand
        </h2>
        {now.dietDemand.length === 0 && now.allergenDemand.length === 0 ? (
          <p className="font-body text-bone-soft">No dietary requests logged yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {now.dietDemand.map((d) => (
              <span
                key={d.key}
                className="rounded-full border border-line px-3 py-1 font-body text-sm text-bone"
              >
                {DIET_LABELS[d.key as DietFlag] ?? d.key} · {d.count}
              </span>
            ))}
            {now.allergenDemand.map((a) => (
              <span
                key={a.key}
                className="rounded-full border border-line px-3 py-1 font-body text-sm text-bone-soft"
              >
                avoiding {ALLERGEN_LABELS[a.key as Allergen] ?? a.key} · {a.count}
              </span>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
