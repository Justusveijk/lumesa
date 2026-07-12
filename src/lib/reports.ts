import type { SupabaseClient } from '@supabase/supabase-js';
import type { QuizAnswers } from '@/types/db';

export interface RangeStats {
  sessions: number;
  recsServed: number;
  pairingRate: number; // 0-1, share of served recs that included a pairing
  topDishes: { dish_id: string; count: number }[];
  dietDemand: { key: string; count: number }[];
  allergenDemand: { key: string; count: number }[];
}

// Aggregates sessions + recommendations for a time range. Reads go through the
// passed authed client so RLS scopes everything to the owner's restaurant
// (owner_read policies on quiz_sessions / recommendations). No PII involved.
export async function rangeStats(
  supabase: SupabaseClient,
  restaurantId: string,
  fromISO: string,
  toISO?: string
): Promise<RangeStats> {
  let sessionQuery = supabase
    .from('quiz_sessions')
    .select('id, answers')
    .eq('restaurant_id', restaurantId)
    .gte('created_at', fromISO);
  if (toISO) sessionQuery = sessionQuery.lt('created_at', toISO);

  const { data: sessionRows } = await sessionQuery;
  const sessions = sessionRows ?? [];
  const sessionIds = sessions.map((s) => s.id);

  const empty: RangeStats = {
    sessions: sessions.length,
    recsServed: 0,
    pairingRate: 0,
    topDishes: [],
    dietDemand: [],
    allergenDemand: [],
  };
  if (sessionIds.length === 0) return empty;

  const { data: recRows } = await supabase
    .from('recommendations')
    .select('dish_id, pairing_dish_id')
    .in('session_id', sessionIds);
  const recs = recRows ?? [];

  const dishCounts = new Map<string, number>();
  let withPairing = 0;
  for (const r of recs) {
    dishCounts.set(r.dish_id, (dishCounts.get(r.dish_id) ?? 0) + 1);
    if (r.pairing_dish_id) withPairing += 1;
  }

  const diet = new Map<string, number>();
  const allergen = new Map<string, number>();
  for (const s of sessions) {
    const a = (s.answers ?? {}) as QuizAnswers;
    (a.diets ?? []).forEach((d) => diet.set(d, (diet.get(d) ?? 0) + 1));
    (a.avoid_allergens ?? []).forEach((x) =>
      allergen.set(x, (allergen.get(x) ?? 0) + 1)
    );
  }

  const toSorted = (m: Map<string, number>) =>
    [...m.entries()].map(([key, count]) => ({ key, count })).sort((x, y) => y.count - x.count);

  return {
    sessions: sessions.length,
    recsServed: recs.length,
    pairingRate: recs.length ? withPairing / recs.length : 0,
    topDishes: [...dishCounts.entries()]
      .map(([dish_id, count]) => ({ dish_id, count }))
      .sort((a, b) => b.count - a.count),
    dietDemand: toSorted(diet),
    allergenDemand: toSorted(allergen),
  };
}

// Boundaries as ISO strings (server local time is fine for V1 reporting).
export function startOfToday(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

export function monthRange(offset = 0): { from: string; to: string } {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const to = new Date(now.getFullYear(), now.getMonth() + offset + 1, 1);
  return { from: from.toISOString(), to: to.toISOString() };
}

// The same weekday one week ago, as a [start, end) day window — for the
// "vs same weekday last week" delta on the Today dashboard.
export function sameWeekdayLastWeek(): { from: string; to: string } {
  const start = new Date();
  start.setDate(start.getDate() - 7);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 1);
  return { from: start.toISOString(), to: end.toISOString() };
}

// N days ago at midnight (for the rolling 7-day demand window).
export function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

export async function sessionCount(
  supabase: SupabaseClient,
  restaurantId: string,
  fromISO: string,
  toISO?: string
): Promise<number> {
  let q = supabase
    .from('quiz_sessions')
    .select('id', { count: 'exact', head: true })
    .eq('restaurant_id', restaurantId)
    .gte('created_at', fromISO);
  if (toISO) q = q.lt('created_at', toISO);
  const { count } = await q;
  return count ?? 0;
}
