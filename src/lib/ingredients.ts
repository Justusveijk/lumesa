import { getAnthropic } from './anthropic';
import { getSupabaseAdmin } from './supabase/admin';

export async function getIngredientDefinition(
  ingredient: string,
  language: string = 'en'
): Promise<string> {
  const { data: cached } = await getSupabaseAdmin()
    .from('ingredient_definitions')
    .select('definition')
    .ilike('ingredient', ingredient)
    .eq('language', language)
    .limit(1)
    .single();

  if (cached?.definition) return cached.definition;

  const resp = await getAnthropic().messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 60,
    messages: [
      {
        role: 'user',
        content: `Define this culinary ingredient in one sentence, under 25 words, conversational and warm. The diner is reading this at a restaurant table and may not be familiar with it. Ingredient: "${ingredient}". Language: ${language}. Return only the definition sentence.`,
      },
    ],
  });

  const definition =
    resp.content[0].type === 'text' ? resp.content[0].text.trim() : '';

  if (definition) {
    await getSupabaseAdmin().from('ingredient_definitions').upsert(
      { ingredient: ingredient.toLowerCase(), language, definition },
      { onConflict: 'ingredient' }
    );
  }

  return definition;
}
