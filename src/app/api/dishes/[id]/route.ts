import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { jsonError } from '@/lib/api';
import { DISH_CATEGORIES } from '@/lib/constants';

const schema = z.object({
  // Allow empty while the chef is still filling in a freshly-added dish.
  name: z.string().max(160).optional(),
  description: z.string().max(600).nullable().optional(),
  price: z.number().nonnegative().nullable().optional(),
  category: z.enum(DISH_CATEGORIES).optional(),
  flavour_tags: z.record(z.string(), z.unknown()).optional(),
  diet_flags: z.record(z.string(), z.boolean()).optional(),
  is_active: z.boolean().optional(),
  // Voids the allergen sign-off when the chef edits allergens (spec §9).
  allergens_confirmed: z.boolean().optional(),
});

// PATCH — inline edit a dish (review + dashboard menu). RLS scopes to the owner.
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const { id } = await params;
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid update' }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from('dishes')
    .update(parsed.data)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) {
    return jsonError('Could not save the change.', 500, error, 'dishes/update');
  }
  if (!data) return NextResponse.json({ error: 'Dish not found' }, { status: 404 });
  return NextResponse.json({ dish: data });
}

// DELETE — remove a dish (cascades its confirmations and pairings).
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const { id } = await params;
  const { error } = await auth.supabase.from('dishes').delete().eq('id', id);
  if (error) {
    return NextResponse.json({ error: 'Could not delete the dish.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
