import { NextResponse } from 'next/server';
import { parseMenuText, parseMenuImage, parseMenuPdf } from '@/lib/parsing';
import { getSupabaseAdmin } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const text = formData.get('text') as string | null;
    const restaurantId = formData.get('restaurantId') as string;

    if (!restaurantId) {
      return NextResponse.json({ error: 'Missing restaurantId' }, { status: 400 });
    }

    let dishes;

    if (text) {
      dishes = await parseMenuText(text);
    } else if (file) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const base64 = buffer.toString('base64');

      if (file.type === 'application/pdf') {
        dishes = await parseMenuPdf(base64);
      } else if (file.type.startsWith('image/')) {
        dishes = await parseMenuImage(base64, file.type);
      } else {
        return NextResponse.json({ error: 'Unsupported file type' }, { status: 400 });
      }
    } else {
      return NextResponse.json({ error: 'No menu data provided' }, { status: 400 });
    }

    // Insert dishes into database
    const dishRows = dishes.map((dish, i) => ({
      restaurant_id: restaurantId,
      name: dish.name,
      description: dish.description,
      price: dish.price,
      category: dish.category,
      flavor_tags: dish.flavor_tags,
      dietary_tags: dish.dietary_tags,
      hunger_fit: dish.hunger_fit,
      ingredients: dish.ingredients,
      display_order: i,
      is_active: true,
    }));

    const { data, error } = await getSupabaseAdmin()
      .from('dishes')
      .insert(dishRows)
      .select();

    if (error) {
      console.error('Insert error:', error);
      return NextResponse.json({ error: 'Failed to save dishes' }, { status: 500 });
    }

    return NextResponse.json({ dishes: data });
  } catch (error) {
    console.error('Parse error:', error);
    return NextResponse.json({ error: 'Failed to parse menu' }, { status: 500 });
  }
}
