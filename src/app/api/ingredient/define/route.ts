import { NextResponse } from 'next/server';
import { z } from 'zod';
import { explainIngredient } from '@/lib/ingredients';
import { rateLimit, clientIp } from '@/lib/ratelimit';

const schema = z.object({
  restaurantId: z.string().uuid(),
  ingredient: z.string().min(1).max(60),
});

export async function POST(request: Request) {
  const gate = rateLimit(`ingredient:${clientIp(request)}`, 60, 60_000);
  if (!gate.ok) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  try {
    const definition = await explainIngredient(
      parsed.data.restaurantId,
      parsed.data.ingredient
    );
    return NextResponse.json({ definition });
  } catch (err) {
    console.error('Ingredient define error:', err);
    return NextResponse.json({ definition: '' });
  }
}
