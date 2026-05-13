import type { Dish, QuizAnswers } from '@/types/db';
import { getAnthropic } from './anthropic';

export async function generateReasoning(
  dish: Dish,
  answers: QuizAnswers
): Promise<string> {
  const resp = await getAnthropic().messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 80,
    messages: [
      {
        role: 'user',
        content: `You explain to a diner why one dish suits them. Write ONE sentence, warm and confident, under 20 words. No preamble. The diner: ${answers.vibe?.join(', ') || 'open to anything'}, ${answers.hunger || 'moderate appetite'}, avoiding ${answers.avoid?.join(', ') || 'nothing'}. The dish: "${dish.name}" — ${dish.description}. Flavours: ${dish.flavor_tags.join(', ')}.`,
      },
    ],
  });

  return resp.content[0].type === 'text' ? resp.content[0].text.trim() : '';
}

export async function generateReasonings(
  dishes: Dish[],
  answers: QuizAnswers
): Promise<string[]> {
  return Promise.all(dishes.map((dish) => generateReasoning(dish, answers)));
}
