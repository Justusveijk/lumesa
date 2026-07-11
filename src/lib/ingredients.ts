import { getAnthropic } from './anthropic';
import { getSupabaseAdmin } from './supabase/admin';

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
