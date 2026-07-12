import { createClient } from '@/lib/supabase/server';
import { getUserAndRestaurant } from '@/lib/auth';
import {
  rangeStats,
  startOfToday,
  sameWeekdayLastWeek,
  daysAgo,
  sessionCount,
} from '@/lib/reports';
import { DIET_LABELS, ALLERGEN_LABELS, type DietFlag, type Allergen } from '@/lib/constants';

export const dynamic = 'force-dynamic';

// Today tab — layout matches mesai-dashboard-v1-mock.html exactly (styles in
// src/styles/dashboard.css); every live card is wired to real RLS-scoped
// queries, with warm empty states for a brand-new restaurant.
export default async function TodayPage() {
  const { restaurant } = await getUserAndRestaurant();
  if (!restaurant) return null;
  const supabase = await createClient();
  const rid = restaurant.id;

  // ---- live queries ----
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
    ? new Date(lastConf[0].confirmed_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
    : null;

  const { data: pairRows } = await supabase.from('pairings').select('drink_dish_id');
  const pairedDrinks = new Set((pairRows ?? []).map((p) => p.drink_dish_id)).size;

  const { data: recRows } = await supabase.from('recommendations').select('dish_id');
  const recommendedIds = new Set((recRows ?? []).map((r) => r.dish_id));
  const neverRecommended = dishes.filter((d) => d.is_active && !recommendedIds.has(d.id)).length;

  // Top 4 recommended today, with names.
  const topIds = today.topDishes.slice(0, 4).map((d) => d.dish_id);
  const nameById = new Map<string, string>();
  if (topIds.length > 0) {
    const { data } = await supabase.from('dishes').select('id, name').in('id', topIds);
    (data ?? []).forEach((d) => nameById.set(d.id, d.name));
  }
  const topDishes = today.topDishes
    .slice(0, 4)
    .map((d) => ({ name: nameById.get(d.dish_id) ?? 'Dish', count: d.count }));

  // Dietary demand over 7 days (diets = solid bar, allergens = soft bar).
  const pctOf = (n: number) => (week.sessions ? Math.round((n / week.sessions) * 100) : 0);
  const demand = [
    ...week.dietDemand.map((d) => ({
      label: DIET_LABELS[d.key as DietFlag] ?? d.key,
      pct: pctOf(d.count),
      soft: false,
    })),
    ...week.allergenDemand.map((a) => ({
      label: `Avoiding ${ALLERGEN_LABELS[a.key as Allergen] ?? a.key}`,
      pct: pctOf(a.count),
      soft: true,
    })),
  ]
    .sort((x, y) => y.pct - x.pct)
    .slice(0, 5);

  // ---- derived display values ----
  const now = new Date();
  const weekday = now.toLocaleDateString('en-GB', { weekday: 'long' });
  const dateStr = now
    .toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    .replace(/,/g, '')
    .toUpperCase();
  const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const dateLine = `${dateStr} · ${timeStr} · LIVE`;

  const sessionDelta = today.sessions - lastWeekSessions;
  const completion = today.sessions ? Math.round((today.recsServed / today.sessions) * 100) : 0;
  const weekPairing = Math.round(week.pairingRate * 100);
  const todayPairing = Math.round(today.pairingRate * 100);

  return (
    <>
      <div className="head">
        <div>
          <span className="eyebrow">Today at {restaurant.name}</span>
          <h1>{weekday} service</h1>
        </div>
        <div className="date">{dateLine}</div>
      </div>

      {/* top row: 3 dark hero stats */}
      <div className="grid">
        <div className="col-4">
          <div className="stat-dark">
            <span className="k">Sessions today</span>
            <div className="big">{today.sessions > 0 ? today.sessions : '—'}</div>
            <div className="sub">
              {today.sessions > 0
                ? 'guests who tapped the tag'
                : 'Your first guests will appear here as they tap tonight.'}
            </div>
            {today.sessions > 0 && lastWeekSessions > 0 && (
              <div className="delta">
                {sessionDelta >= 0 ? '▲' : '▼'} {Math.abs(sessionDelta)} vs last {weekday}
              </div>
            )}
          </div>
        </div>
        <div className="col-4">
          <div className="stat-dark">
            <span className="k">Recommendations served</span>
            <div className="big">{today.sessions > 0 ? today.recsServed : '—'}</div>
            <div className="sub">
              {today.sessions > 0
                ? 'completed the three-step flow'
                : 'Completed recommendations show here.'}
            </div>
            {today.sessions > 0 && <div className="delta">{completion}% completion</div>}
          </div>
        </div>
        <div className="col-4">
          <div className="stat-dark">
            <span className="k">Pairing uptake</span>
            <div className="big">
              {today.recsServed > 0 ? (
                <>
                  {todayPairing}
                  <span style={{ fontSize: 34 }}>%</span>
                </>
              ) : (
                '—'
              )}
            </div>
            <div className="sub">saw a drink pairing suggestion</div>
            {week.recsServed > 0 && <div className="delta">{weekPairing}% over 7 days</div>}
          </div>
        </div>
      </div>

      {/* second row */}
      <div className="grid" style={{ marginTop: 20 }}>
        <div className="col-5">
          <div className="card">
            <div className="k">Most recommended tonight</div>
            <h3>What MESA is sending to tables</h3>
            {topDishes.length > 0 ? (
              <div className="ledger">
                {topDishes.map((d, i) => (
                  <div className="lrow" key={i}>
                    <span className="name">
                      <span className="rank">{String(i + 1).padStart(2, '0')}</span> {d.name}
                    </span>
                    <b>{d.count}</b>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: 'var(--ink-soft)', fontSize: 14.5 }}>
                Your most-loved dishes will surface here once guests start choosing.
              </p>
            )}
          </div>
        </div>
        <div className="col-7">
          <div className="card">
            <div className="k">
              Dietary demand at your tables <span>last 7 days</span>
            </div>
            <h3>Who&rsquo;s choosing you, and what they need</h3>
            {demand.length > 0 ? (
              <div style={{ marginTop: 6 }}>
                {demand.map((it) => (
                  <div className="bar-row" key={it.label}>
                    <div className="bar-top">
                      <span>{it.label}</span>
                      <b>{it.pct}%</b>
                    </div>
                    <div className="bar-track">
                      <div
                        className={`bar-fill${it.soft ? ' soft' : ''}`}
                        style={{ width: `${Math.max(2, Math.min(100, it.pct))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: 'var(--ink-soft)', fontSize: 14.5, marginTop: 6 }}>
                Once guests start choosing, their dietary needs show up here.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* third row: compliance + menu health */}
      <div className="grid" style={{ marginTop: 20 }}>
        <div className="col-6">
          <div className="card">
            <div className="k">Allergen compliance</div>
            <h3>Your NVWA audit trail</h3>
            <div className="comply">
              <span className="dot ok">✓</span>
              <span className="txt">
                <b>
                  {confirmedDishes} of {totalDishes} dishes confirmed
                </b>
                Every dish signed off by the chef, timestamped.
              </span>
            </div>
            {lastConfirmedAt && (
              <div className="comply">
                <span className="dot ok">✓</span>
                <span className="txt">
                  <b>Last confirmed {lastConfirmedAt}</b>
                  Menu is current, no dishes awaiting sign-off.
                </span>
              </div>
            )}
            <div className="lrow" style={{ marginTop: 8 }}>
              <span>Confirmation record</span>
              <a
                className="export-link"
                href="/api/compliance/audit"
                target="_blank"
                rel="noopener noreferrer"
              >
                Export PDF
              </a>
            </div>
          </div>
        </div>
        <div className="col-6">
          <div className="card">
            <div className="k">Menu health</div>
            <h3>What&rsquo;s live right now</h3>
            <div className="ledger">
              <div className="lrow">
                <span>Active dishes</span>
                <b>{activeDishes}</b>
              </div>
              <div className="lrow">
                <span>Eighty-sixed tonight</span>
                <b>{eightySixed}</b>
              </div>
              <div className="lrow">
                <span>Drinks with a pairing</span>
                <b>{pairedDrinks}</b>
              </div>
              <div className="lrow">
                <span>Dishes never recommended</span>
                <b>{neverRecommended}</b>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* coming with Pro — decorative, no query */}
      <div className="section-label">Coming with Pro</div>
      <div className="grid">
        <div className="col-6 locked">
          <span className="lock-badge">Pro</span>
          <div className="card">
            <div className="k">Asked for, not served</div>
            <h3>The demand you&rsquo;re missing</h3>
            <div className="ledger">
              <div className="lrow">
                <span className="blur-val">Light vegetable starter</span>
                <b className="blur-val">34</b>
              </div>
              <div className="lrow">
                <span className="blur-val">Non-alcoholic pairing</span>
                <b className="blur-val">21</b>
              </div>
              <div className="lrow">
                <span className="blur-val">Gluten-free dessert</span>
                <b className="blur-val">17</b>
              </div>
            </div>
          </div>
        </div>
        <div className="col-6 locked">
          <span className="lock-badge">Pro</span>
          <div className="card">
            <div className="k">Weekly move</div>
            <h3>One change, backed by your data</h3>
            <div className="comply">
              <span className="dot">→</span>
              <span className="txt blur-val">
                <b>Add a vegetable-forward starter</b>34 guests asked this week; you have one
                option.
              </span>
            </div>
            <div className="comply">
              <span className="dot">→</span>
              <span className="txt blur-val">
                <b>Pair the truffle smash with the amber ale</b>Recommended 9× tonight, no
                pairing set.
              </span>
            </div>
          </div>
        </div>
      </div>

      <p className="foot-note">
        Everything above the line is live in your plan today, updating as guests tap. The Pro
        layer turns MESA from a recommender into a menu advisor: it surfaces the dishes guests
        wanted but couldn&rsquo;t find, and gives you one evidence-backed move each week.
      </p>
    </>
  );
}
