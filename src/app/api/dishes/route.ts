import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { DISH_CATEGORIES } from '@/lib/constants';

const schema = z.object({
  restaurant_id: z.string().uuid(),
  name: z.string().min(1).max(160),
  description: z.string().max(600).optional().nullable(),
  price: z.number().nonnegative().optional().nullable(),
  category: z.enum(DISH_CATEGORIES),
});

// Create a dish manually (onboarding review + dashboard "Add dish"). New dishes
// start unconfirmed and inactive; the chef must sign off allergens first.
export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid dish' }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from('dishes')
    .insert({
      restaurant_id: parsed.data.restaurant_id,
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      price: parsed.data.price ?? null,
      category: parsed.data.category,
      flavour_tags: {},
      diet_flags: {},
      ai_allergens: {},
      parse_confidence: 'high',
      is_active: false,
      allergens_confirmed: false,
    })
    .select('*')
    .single();

  if (error) {
    console.error('Create dish error:', error);
    return NextResponse.json({ error: 'Could not add the dish.' }, { status: 500 });
  }
  return NextResponse.json({ dish: data });
}
