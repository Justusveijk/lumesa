import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser, getUserAndRestaurant } from '@/lib/auth';
import { TAG_MATERIALS } from '@/lib/constants';
import { sendEmail, OPS_INBOX } from '@/lib/email';

const schema = z.object({
  material: z.enum(TAG_MATERIALS.map((m) => m.key) as [string, ...string[]]).optional(),
  quantity: z.number().int().min(1).max(2000).optional(),
});

// Reorder NFC tags from Settings (spec §11). Inserts a tag_orders row and emails
// ops. Defaults to the restaurant's current material and table count.
export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid order' }, { status: 400 });

  const { restaurant } = await getUserAndRestaurant();
  if (!restaurant) return NextResponse.json({ error: 'No restaurant' }, { status: 403 });

  const material = parsed.data.material ?? restaurant.tag_material ?? 'steel';
  const quantity = parsed.data.quantity ?? restaurant.table_count ?? 1;

  const { error } = await auth.supabase.from('tag_orders').insert({
    restaurant_id: restaurant.id,
    material,
    quantity,
    status: 'requested',
  });
  if (error) {
    console.error('Tag order error:', error);
    return NextResponse.json({ error: 'Could not place the order.' }, { status: 500 });
  }

  await sendEmail({
    to: OPS_INBOX,
    subject: `MESA tag reorder — ${restaurant.name}`,
    text: [
      `${restaurant.name} reordered tags.`,
      ``,
      `Tag order: ${quantity} × ${material}`,
      `Slug: ${restaurant.slug}`,
    ].join('\n'),
  });

  return NextResponse.json({ ok: true, material, quantity });
}
