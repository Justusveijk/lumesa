import { getAnthropic } from './anthropic';
import type { Dish, DishWithAllergens, QuizAnswers, Pairing } from '@/types/db';

const MODEL = 'claude-haiku-4-5-20251001';

export interface RankedPick {
  dish: DishWithAllergens;
  rank: 1 | 2 | 3;
  reasoning: string;
  pairingDishId: string | null;
}

// Ranks the already-safe candidates into the final three and writes a one-line
// reason plus a pairing pick (spec §10). The hard filter has already run, so the
// model only ever sees safe dishes — it cannot reintroduce an unsafe one.
export async function rankAndReason(
  answers: QuizAnswers,
  candidates: DishWithAllergens[],
  drinks: Dish[],
  pairings: Map<string, Pairing[]>
): Promise<RankedPick[]> {
  const n = Math.min(3, candidates.length);
  if (n === 0) return [];

  const fallback = () => deterministic(candidates, drinks, pairings, n);

  try {
    const dishLines = candidates.map((d) => ({
      id: d.id,
      name: d.name,
      description: d.description,
      flavour: d.flavour_tags,
    }));
    const drinkLines = drinks.map((d) => ({ id: d.id, name: d.name }));

    const prompt = `A diner answered a short quiz. Pick the best ${n} dishes for them from the SAFE candidates and rank them. For each, write one short reason (British English, no em-dashes, warm and specific, max 18 words) and choose one pairing drink id from the drinks list (or null if none fits).

Diner answers: ${JSON.stringify(answers)}

Safe candidate dishes: ${JSON.stringify(dishLines)}

Available drinks: ${JSON.stringify(drinkLines)}

Return STRICT JSON only, no prose:
[{ "dish_id": string, "reason": string, "pairing_drink_id": string | null }]
Exactly ${n} items, ranked best first. Only use dish_id values from the candidates and pairing ids from the drinks.`;

    const resp = await getAnthropic().messages.create({
      model: MODEL,
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }],
    });
    const text = resp.content[0]?.type === 'text' ? resp.content[0].text : '[]';
    const cleaned = text
      .trim()
      .replace(/^```(?:json)?/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsed = JSON.parse(cleaned) as {
      dish_id: string;
      reason: string;
      pairing_drink_id: string | null;
    }[];

    const byId = new Map(candidates.map((c) => [c.id, c]));
    const drinkIds = new Set(drinks.map((d) => d.id));
    const picks: RankedPick[] = [];
    const used = new Set<string>();

    for (const p of parsed) {
      const dish = byId.get(p.dish_id);
      if (!dish || used.has(dish.id)) continue;
      used.add(dish.id);
      picks.push({
        dish,
        rank: (picks.length + 1) as 1 | 2 | 3,
        reasoning: typeof p.reason === 'string' ? p.reason.trim() : '',
        pairingDishId:
          p.pairing_drink_id && drinkIds.has(p.pairing_drink_id)
            ? p.pairing_drink_id
            : defaultPairing(dish.id, pairings, drinks),
      });
      if (picks.length === n) break;
    }

    // Top up if the model returned too few valid picks.
    if (picks.length < n) {
      for (const c of candidates) {
        if (picks.length === n) break;
        if (used.has(c.id)) continue;
        used.add(c.id);
        picks.push({
          dish: c,
          rank: (picks.length + 1) as 1 | 2 | 3,
          reasoning: '',
          pairingDishId: defaultPairing(c.id, pairings, drinks),
        });
      }
    }
    return picks.length === n ? picks : fallback();
  } catch (err) {
    console.error('Ranking fell back to deterministic:', err);
    return fallback();
  }
}

function defaultPairing(
  dishId: string,
  pairings: Map<string, Pairing[]>,
  drinks: Dish[]
): string | null {
  const explicit = pairings.get(dishId)?.[0];
  if (explicit) return explicit.drink_dish_id;
  return drinks[0]?.id ?? null;
}

function deterministic(
  candidates: DishWithAllergens[],
  drinks: Dish[],
  pairings: Map<string, Pairing[]>,
  n: number
): RankedPick[] {
  return candidates.slice(0, n).map((dish, i) => ({
    dish,
    rank: (i + 1) as 1 | 2 | 3,
    reasoning: '',
    pairingDishId: defaultPairing(dish.id, pairings, drinks),
  }));
}
