import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { getSafeCandidates, getActiveDrinks, getPairingsFor } from '@/lib/matching';
import { rankAndReason } from '@/lib/reasoning';
import { rateLimit, clientIp } from '@/lib/ratelimit';
import { EU_ALLERGENS } from '@/lib/constants';
import type { Recommendation, Dish, Pairing } from '@/types/db';

export const maxDuration = 30;

const answersSchema = z.object({
  mood: z.string().optional(),
  hunger: z.enum(['light', 'regular', 'hungry']).optional(),
  occasion: z.string().optional(),
  spice: z.number().int().min(0).max(3).optional(),
  diets: z.array(z.string()).optional(),
  avoid_allergens: z.array(z.enum(EU_ALLERGENS)).optional(),
});

const bodySchema = z.object({
  restaurantId: z.string().uuid(),
  answers: answersSchema,
});

// Public. Hard allergen/diet filter first, then Haiku ranks the safe set. Honest
// fallback: fewer than 3 safe dishes returns only what is safe, never padded.
export async function POST(request: Request) {
  const gate = rateLimit(`recommend:${clientIp(request)}`, 20, 60_000);
  if (!gate.ok) {
    return NextResponse.json(
      { error: 'One moment, too many requests.' },
      { status: 429, headers: { 'Retry-After': String(gate.retryAfterSeconds) } }
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
  const { restaurantId, answers } = parsed.data;

  try {
    const { candidates, safeCount, totalActive } = await getSafeCandidates(
      restaurantId,
      answers
    );

    console.log(
      `[recommend] restaurant=${restaurantId} answers=${JSON.stringify(answers)} ` +
        `candidates(before Haiku)=${candidates.length} safeCount=${safeCount} totalActive=${totalActive}`
    );

    if (candidates.length === 0) {
      // Honest fallback: nothing safe to show.
      await storeSession(restaurantId, answers, []);
      return NextResponse.json({ recommendations: [], safeCount: 0, totalActive });
    }

    const candidateIds = candidates.map((c) => c.id);
    const [drinks, pairings] = await Promise.all([
      getActiveDrinks(restaurantId),
      getPairingsFor(candidateIds),
    ]);

    const picks = await rankAndReason(answers, candidates, drinks, pairings);
    const drinkById = new Map(drinks.map((d) => [d.id, d]));

    const recommendations: Recommendation[] = picks.map((p) => {
      const pairingDish = p.pairingDishId ? drinkById.get(p.pairingDishId) : undefined;
      const note = pairingNote(p.dish.id, p.pairingDishId, pairings);
      return {
        rank: p.rank,
        dish: p.dish as Dish,
        reasoning: p.reasoning,
        pairing: pairingDish ? { dish: pairingDish, note } : undefined,
      };
    });

    await storeSession(restaurantId, answers, picks.map((p) => ({
      dish_id: p.dish.id,
      rank: p.rank,
      reasoning: p.reasoning,
      pairing_dish_id: p.pairingDishId,
    })));

    return NextResponse.json({ recommendations, safeCount, totalActive });
  } catch (err) {
    console.error('Recommend error:', err);
    return NextResponse.json({ error: 'Could not find recommendations.' }, { status: 500 });
  }
}

function pairingNote(
  dishId: string,
  pairingDishId: string | null,
  pairings: Map<string, Pairing[]>
): string | null {
  if (!pairingDishId) return null;
  const match = pairings.get(dishId)?.find((p) => p.drink_dish_id === pairingDishId);
  return match?.note ?? null;
}

// Persist the session (no PII) and its recommendations for reporting (spec §5, §11).
async function storeSession(
  restaurantId: string,
  answers: unknown,
  recs: { dish_id: string; rank: number; reasoning: string; pairing_dish_id: string | null }[]
) {
  const admin = getSupabaseAdmin();
  const { data: session } = await admin
    .from('quiz_sessions')
    .insert({ restaurant_id: restaurantId, answers })
    .select('id')
    .single();
  if (session && recs.length > 0) {
    await admin.from('recommendations').insert(
      recs.map((r) => ({
        session_id: session.id,
        dish_id: r.dish_id,
        rank: r.rank,
        reasoning: r.reasoning || null,
        pairing_dish_id: r.pairing_dish_id,
      }))
    );
  }
}
