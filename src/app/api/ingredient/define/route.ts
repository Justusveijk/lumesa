import { NextResponse } from 'next/server';
import { getIngredientDefinition } from '@/lib/ingredients';

export async function POST(request: Request) {
  try {
    const { ingredient, language = 'en' } = await request.json();

    if (!ingredient) {
      return NextResponse.json({ error: 'Missing ingredient' }, { status: 400 });
    }

    const definition = await getIngredientDefinition(ingredient, language);
    return NextResponse.json({ definition });
  } catch (error) {
    console.error('Ingredient define error:', error);
    return NextResponse.json({ error: 'Failed to define ingredient' }, { status: 500 });
  }
}
