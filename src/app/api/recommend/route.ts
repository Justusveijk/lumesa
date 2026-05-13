import { NextResponse } from 'next/server';
import type { QuizAnswers, Recommendation } from '@/types/db';
import { findCandidates, findPairedDrink } from '@/lib/matching';
import { generateReasonings } from '@/lib/reasoning';
import { getSupabaseAdmin } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { restaurantId, answers } = body as {
      restaurantId: string;
      answers: QuizAnswers;
    };

    if (!restaurantId || !answers?.intent) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const candidates = await findCandidates(restaurantId, answers);
    const top3 = candidates.slice(0, 3);

    if (top3.length === 0) {
      return NextResponse.json({ recommendations: [] });
    }

    const [reasonings, pairedDrinks] = await Promise.all([
      generateReasonings(top3, answers),
      answers.intent !== 'drinks'
        ? Promise.all(top3.map((dish) => findPairedDrink(restaurantId, dish)))
        : Promise.resolve(top3.map(() => null)),
    ]);

    const recommendations: Recommendation[] = top3.map((dish, i) => ({
      dish,
      reasoning: reasonings[i],
      paired_drink: pairedDrinks[i] || undefined,
    }));

    // Save quiz session
    await getSupabaseAdmin().from('quiz_sessions').insert({
      restaurant_id: restaurantId,
      diner_intent: answers.intent,
      hunger_level: answers.hunger || null,
      vibe_tags: answers.vibe || [],
      avoid_tags: answers.avoid || [],
      recommended_dish_ids: top3.map((d) => d.id),
    });

    return NextResponse.json({ recommendations });
  } catch (error) {
    console.error('Recommend error:', error);
    return NextResponse.json({ error: 'Failed to generate recommendations' }, { status: 500 });
  }
}
