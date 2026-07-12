import { createClient } from '@/lib/supabase/server';
import { getUserAndRestaurant } from '@/lib/auth';
import {
  rangeStats,
  startOfToday,
  sameWeekdayLastWeek,
  daysAgo,
  sessionCount,
} from '@/lib/reports';
import { DarkStatCard, type DarkStatRow } from '@/components/brand/DarkStatCard';
import { Surface } from '@/components/brand/Surface';
import { Ledger, LedgerRow } from '@/components/brand/Ledger';
import { DIET_LABELS, ALLERGEN_LABELS, type DietFlag, type Allergen } from '@/lib/constants';

export const dynamic = 'force-dynamic';

// ---- small presentational helpers (server components) ----

function CardHead({ title, badge }: { title: string; badge?: string }) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <p className="font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">{title}</p>
      {badge && (
        <span className="rounded-full border border-terracotta/40 px-2 py-0.5 font-mono text-[9px] uppercase tracking-eyebrow text-terracotta">
          {badge}
        </span>
      )}
    </div>
  );
}

function DemandBars({ items }: { items: { label: string; pct: number }[] }) {
  return (
    <div className="space-y-3">
      {items.map((it) => (
        <div key={it.label}>
          <div className="mb-1 flex items-baseline justify-between">
            <span className="font-body text-sm text-bone">{it.label}</span>
            <span className="font-mono text-xs text-bone-mid">{it.pct}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-clay/50">
            <div
              className="h-full rounded-full bg-terracotta"
              style={{ width: `${Math.max(2, Math.min(100, it.pct))}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

// Decorative, blurred "Coming with Pro" teaser — no query (Fix Pack 3 §1).
function ProTeaser({ title, lines }: { title: string; lines: string[] }) {
  return (
    <Surface className="relative overflow-hidden p-6">
      <CardHead title={title} badge="Pro" />
      <div className="select-none blur-[3px]" aria-hidden>
        {lines.map((l, i) => (
          <div key={i} className="mb-2 flex items-baseline justify-between">
            <span className="font-body text-sm text-bone-soft">{l}</span>
            <span className="font-display text-lg text-bone">{['62%', '18', '+9%'][i % 3]}</span>
          </div>
        ))}
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="rounded-full border border-line bg-cream-light/80 px-4 py-1.5 font-mono text-[10px] uppercase tracking-eyebrow text-bone-soft">
          Coming with Pro
        </span>
      </div>
    </Surface>
  );
}

export default async function TodayPage() {
  const { restaurant } = await getUserAndRestaurant();
  if (!restaurant) return null;
  const supabase = await createClient();
  const rid = restaurant.id;

  // ---- live queries (RLS-scoped; all from existing tables) ----
  const today = await rangeStats(supabase, rid, startOfToday());
  const lw = sameWeekdayLastWeek();
  const lastWeekSessions = await sessionCount(supabase, rid, lw.from, lw.to);
  const week = await rangeStats(supabase, rid, daysAgo(7));

  const { data: dishRows } = await supabase
    .from('dishes')
    .select('id, is_active, allergens_confirmed')
    .eq('restaurant_id', rid);
  const dishes = dishRows ?? [];
  const totalDishes = dishes.length;
  const confirmedDishes = dishes.filter((d) => d.allergens_confirmed).length;
  const activeDishes = dishes.filter((d) => d.is_active).length;
  const eightySixed = dishes.filter((d) => !d.is_active).length;

  const { data: lastConf } = await supabase
    .from('allergen_confirmations')
    .select('confirmed_at')
    .order('confirmed_at', { ascending: false })
    .limit(1);
  const lastConfirmedAt = lastConf?.[0]?.confirmed_at
    ? new Date(lastConf[0].confirmed_at).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
      })
    : null;

  const { data: pairRows } = await supabase.from('pairings').select('dish_id');
  const dishesWithPairing = new Set((pairRows ?? []).map((p) => p.dish_id)).size;

  const { data: recRows } = await supabase.from('recommendations').select('dish_id');
  const recommendedIds = new Set((recRows ?? []).map((r) => r.dish_id));
  const neverRecommended = dishes.filter((d) => d.is_active && !recommendedIds.has(d.id)).length;

  // Most recommended today.
  let topName: string | null = null;
  if (today.topDishes[0]) {
    const { data } = await supabase
      .from('dishes')
      .select('name')
      .eq('id', today.topDishes[0].dish_id)
      .maybeSingle();
    topName = data?.name ?? null;
  }

  // Dietary demand over 7 days as % of sessions.
  const demandItems = [
    ...week.dietDemand.map((d) => ({
      label: DIET_LABELS[d.key as DietFlag] ?? d.key,
      pct: week.sessions ? Math.round((d.count / week.sessions) * 100) : 0,
    })),
    ...week.allergenDemand.map((a) => ({
      label: `Avoiding ${ALLERGEN_LABELS[a.key as Allergen] ?? a.key}`,
      pct: week.sessions ? Math.round((a.count / week.sessions) * 100) : 0,
    })),
  ]
    .sort((x, y) => y.pct - x.pct)
    .slice(0, 6);

  const weekday = new Date().toLocaleDateString('en-GB', { weekday: 'long' });
  const sessionDelta = today.sessions - lastWeekSessions;
  const completion = today.sessions ? Math.round((today.recsServed / today.sessions) * 100) : 0;

  const sessionRows: DarkStatRow[] =
    today.sessions > 0
      ? [
          { label: 'Recommendations served', value: String(today.recsServed) },
          { label: 'Completion rate', value: `${completion}%` },
          { label: 'Saw a drink pairing', value: `${Math.round(today.pairingRate * 100)}%` },
        ]
      : [];

  return (
    <div className="space-y-8">
      <div className="flex items-baseline justify-between">
        <h1 className="font-display text-3xl tracking-display text-bone">Today</h1>
        <span className="font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">
          {restaurant.name}
        </span>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Sessions today — dark hero card */}
        <DarkStatCard
          label={`Today — ${restaurant.name}`}
          value={today.sessions > 0 ? String(today.sessions) : '—'}
          sub={
            today.sessions > 0
              ? lastWeekSessions > 0
                ? `${sessionDelta >= 0 ? '+' : ''}${sessionDelta} vs last ${weekday}`
                : 'sessions today'
              : 'Your first guests will appear here as they tap tonight.'
          }
          rows={sessionRows}
        />

        {/* Most recommended */}
        <Surface className="p-6">
          <CardHead title="Most recommended today" />
          {topName ? (
            <>
              <p className="font-display text-3xl tracking-display text-bone">{topName}</p>
              <p className="mt-2 font-body text-sm text-bone-soft">
                recommended {today.topDishes[0].count}{' '}
                {today.topDishes[0].count === 1 ? 'time' : 'times'} today
              </p>
            </>
          ) : (
            <p className="font-body text-bone-soft">
              Your most-loved dish will surface here once guests start choosing.
            </p>
          )}
        </Surface>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Dietary demand (7 days) */}
        <Surface className="p-6">
          <CardHead title="Dietary demand · 7 days" />
          {demandItems.length > 0 && week.sessions > 0 ? (
            <DemandBars items={demandItems} />
          ) : (
            <p className="font-body text-bone-soft">
              Once guests start choosing, their dietary needs show up here.
            </p>
          )}
        </Surface>

        {/* Allergen compliance — never empty (data from onboarding) */}
        <Surface className="p-6">
          <CardHead title="Allergen compliance" />
          <p className="font-display text-3xl tracking-display text-bone">
            {confirmedDishes}
            <span className="text-bone-mid"> / {totalDishes}</span>
          </p>
          <p className="mt-1 font-body text-sm text-bone-soft">
            dishes chef-confirmed
            {lastConfirmedAt ? ` · last signed off ${lastConfirmedAt}` : ''}
          </p>
          <a
            href="/api/compliance/audit"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-block rounded-full bg-bone px-5 py-2 font-body text-sm font-semibold text-cream-light transition-colors hover:bg-terracotta"
          >
            Export PDF
          </a>
        </Surface>
      </div>

      {/* Menu health */}
      <Surface className="p-6">
        <CardHead title="Menu health" />
        <Ledger>
          <LedgerRow label="Active dishes" value={activeDishes} />
          <LedgerRow label="Eighty-sixed" value={eightySixed} muted={eightySixed === 0} />
          <LedgerRow label="With a drink pairing" value={dishesWithPairing} />
          <LedgerRow
            label="Never recommended yet"
            value={neverRecommended}
            muted={neverRecommended === 0}
          />
        </Ledger>
      </Surface>

      {/* Coming with Pro — decorative teasers, no query */}
      <div className="grid gap-6 md:grid-cols-2">
        <ProTeaser
          title="Weekly trends"
          lines={['Sessions this week', 'Pairing attach', 'Repeat guests']}
        />
        <ProTeaser
          title="Wanted, not served"
          lines={['Vegan mains', 'Gluten-free dessert', 'Low-spice options']}
        />
      </div>
    </div>
  );
}
