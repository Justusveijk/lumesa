import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { getSafeCandidates, getActiveDrinks, getPairingsFor } from '@/lib/matching';
import { rankAndReason } from '@/lib/reasoning';
import { explainIngredients } from '@/lib/ingredients';
import { rateLimit, clientIp } from '@/lib/ratelimit';
import { recommendRequestSchema } from '@/lib/recommend-schema';
import type { Recommendation, Dish, Pairing } from '@/types/db';

export const maxDuration = 30;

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

  const parsed = recommendRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    // Surface exactly which field mismatched (server log always; response body
    // in development) so a client/route schema drift is never silent again.
    console.error('[recommend] invalid request:', JSON.stringify(parsed.error.issues));
    const isDev = process.env.NODE_ENV !== 'production';
    return NextResponse.json(
      { error: 'Invalid request', ...(isDev ? { detail: parsed.error.issues } : {}) },
      { status: 400 }
    );
  }
  const { restaurantId, answers } = parsed.data;

  // STAGE 1 — determine what is SAFE. This is the only stage that may error the
  // diner: if we cannot compute the safe set (DB unreachable), we must not show
  // a false "nothing safe" result.
  let candidates: Awaited<ReturnType<typeof getSafeCandidates>>['candidates'] = [];
  let safeCount = 0;
  let totalActive = 0;
  try {
    ({ candidates, safeCount, totalActive } = await getSafeCandidates(restaurantId, answers));
  } catch (err) {
    console.error('[recommend] candidate selection failed:', err);
    return NextResponse.json(
      { error: 'Could not load recommendations.' },
      { status: 503 }
    );
  }

  console.log(
    `[recommend] restaurant=${restaurantId} answers=${JSON.stringify(answers)} ` +
      `candidates(before Haiku)=${candidates.length} safeCount=${safeCount} totalActive=${totalActive}`
  );

  if (candidates.length === 0) {
    // Genuine honest fallback: we know the safe set, and it is empty.
    await safeStore(restaurantId, answers, []);
    return NextResponse.json({ recommendations: [], safeCount: 0, totalActive });
  }

  // STAGE 2 — rank + decorate + persist. Everything here is BEST-EFFORT: the
  // allergen/diet filter has already guaranteed safety, so any failure below
  // (LLM, pairing lookup, persistence) must degrade to deterministic safe
  // dishes, never deny the diner what is safe (Fix Pack: resilience rule).
  try {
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

    await safeStore(
      restaurantId,
      answers,
      picks.map((p) => ({
        dish_id: p.dish.id,
        rank: p.rank,
        reasoning: p.reasoning,
        pairing_dish_id: p.pairingDishId,
      }))
    );

    // Pre-load ingredient explanations for the three dishes so tooltips open
    // instantly (Fix Pack §2). Cache-first + one Haiku call; failure -> {}.
    const ingredients = picks.flatMap((p) => p.dish.ingredients ?? []);
    const explanations = await explainIngredients(restaurantId, ingredients).catch(() => ({}));

    return NextResponse.json({ recommendations, safeCount, totalActive, explanations });
  } catch (err) {
    // Degrade, do NOT error: return the safe candidates ranked deterministically.
    console.error('[recommend] ranking/persist failed, using deterministic safe fallback:', err);
    const n = Math.min(3, candidates.length);
    const recommendations: Recommendation[] = candidates.slice(0, n).map((dish, i) => ({
      rank: (i + 1) as 1 | 2 | 3,
      dish: dish as Dish,
      reasoning: '',
      pairing: undefined,
    }));
    return NextResponse.json({ recommendations, safeCount, totalActive });
  }
}

// Persistence is never allowed to break the response.
async function safeStore(
  restaurantId: string,
  answers: unknown,
  recs: { dish_id: string; rank: number; reasoning: string; pairing_dish_id: string | null }[]
) {
  try {
    await storeSession(restaurantId, answers, recs);
  } catch (err) {
    console.error('[recommend] storeSession failed (non-fatal):', err);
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
