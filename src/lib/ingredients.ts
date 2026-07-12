import { getAnthropic } from './anthropic';
import { getSupabaseAdmin } from './supabase/admin';

const MODEL = 'claude-haiku-4-5-20251001';

// Explains many ingredients at once for the diner tooltips (Fix Pack): reads the
// per-restaurant cache first, then makes ONE Haiku call for whatever is missing,
// caches those, and returns a { lowercased-ingredient: explanation } map. Any
// failure is swallowed — a missing ingredient simply gets no tooltip, never a
// loading state in the diner's face.
export async function explainIngredients(
  restaurantId: string,
  ingredients: string[]
): Promise<Record<string, string>> {
  const keys = [...new Set(ingredients.map((i) => i.trim().toLowerCase()).filter(Boolean))];
  if (keys.length === 0) return {};

  const admin = getSupabaseAdmin();
  const out: Record<string, string> = {};

  const { data: cached } = await admin
    .from('ingredient_explanations')
    .select('ingredient, explanation')
    .eq('restaurant_id', restaurantId)
    .in('ingredient', keys);
  (cached ?? []).forEach((r) => {
    out[r.ingredient] = r.explanation;
  });

  const missing = keys.filter((k) => !(k in out));
  if (missing.length === 0) return out;

  try {
    const resp = await getAnthropic().messages.create({
      model: MODEL,
      max_tokens: 900,
      messages: [
        {
          role: 'user',
          content: `Explain each of these culinary ingredients in one warm sentence, under 22 words, British English, no em-dashes, for a diner reading it at the table. Return STRICT JSON only: an object mapping each ingredient (exactly as given) to its explanation. Ingredients: ${JSON.stringify(missing)}`,
        },
      ],
    });
    const text = resp.content[0]?.type === 'text' ? resp.content[0].text : '{}';
    const cleaned = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned) as Record<string, string>;

    const rows: { restaurant_id: string; ingredient: string; explanation: string }[] = [];
    for (const k of missing) {
      const v = parsed[k] ?? parsed[k.trim()];
      if (typeof v === 'string' && v.trim()) {
        out[k] = v.trim();
        rows.push({ restaurant_id: restaurantId, ingredient: k, explanation: v.trim() });
      }
    }
    if (rows.length > 0) {
      await admin
        .from('ingredient_explanations')
        .upsert(rows, { onConflict: 'restaurant_id,ingredient' });
    }
  } catch (err) {
    console.error('explainIngredients failed (tooltips degrade to none):', err);
  }
  return out;
}

// Explains an unfamiliar ingredient in one warm sentence, cached per ingredient
// per restaurant (spec §10). Cache is permanent — culinary meanings don't change.
export async function explainIngredient(
  restaurantId: string,
  ingredient: string
): Promise<string> {
  const key = ingredient.trim().toLowerCase();
  const admin = getSupabaseAdmin();

  const { data: cached } = await admin
    .from('ingredient_explanations')
    .select('explanation')
    .eq('restaurant_id', restaurantId)
    .eq('ingredient', key)
    .maybeSingle();
  if (cached?.explanation) return cached.explanation;

  const resp = await getAnthropic().messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 70,
    messages: [
      {
        role: 'user',
        content: `Explain this culinary ingredient in one warm sentence, under 25 words, British English, no em-dashes. A diner is reading it at the table and may not know it. Ingredient: "${ingredient}". Return only the sentence.`,
      },
    ],
  });

  const explanation = resp.content[0]?.type === 'text' ? resp.content[0].text.trim() : '';
  if (explanation) {
    await admin
      .from('ingredient_explanations')
      .upsert(
        { restaurant_id: restaurantId, ingredient: key, explanation },
        { onConflict: 'restaurant_id,ingredient' }
      );
  }
  return explanation;
}
