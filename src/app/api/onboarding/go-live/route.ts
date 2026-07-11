import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { sendEmail, OPS_INBOX } from '@/lib/email';

const schema = z.object({ id: z.string().uuid() });

// Step 4 — go live. Gate: every dish must be allergen-confirmed. On success:
// activate the menu, flip status to live, order tags, and email ops.
export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  const restaurantId = parsed.data.id;

  const { data: restaurant } = await auth.supabase
    .from('restaurants')
    .select('*')
    .eq('id', restaurantId)
    .maybeSingle();
  if (!restaurant) return NextResponse.json({ error: 'Restaurant not found' }, { status: 403 });

  const { data: dishes } = await auth.supabase
    .from('dishes')
    .select('id, allergens_confirmed')
    .eq('restaurant_id', restaurantId);

  const total = dishes?.length ?? 0;
  const unconfirmed = (dishes ?? []).filter((d) => !d.allergens_confirmed).length;
  if (total === 0) {
    return NextResponse.json({ error: 'Add some dishes before going live.' }, { status: 400 });
  }
  if (unconfirmed > 0) {
    return NextResponse.json(
      { error: `${unconfirmed} dish${unconfirmed === 1 ? '' : 'es'} still need allergen sign-off.` },
      { status: 400 }
    );
  }

  // Activate the reviewed menu and go live.
  await auth.supabase.from('dishes').update({ is_active: true }).eq('restaurant_id', restaurantId);

  const wentLiveAt = new Date().toISOString();
  const { error: liveErr } = await auth.supabase
    .from('restaurants')
    .update({ status: 'live', went_live_at: wentLiveAt, onboarding_step: 4 })
    .eq('id', restaurantId);
  if (liveErr) {
    console.error('Go-live error:', liveErr);
    return NextResponse.json({ error: 'Could not go live.' }, { status: 500 });
  }

  // Order the NFC tags (material × table count).
  const quantity = restaurant.table_count ?? 1;
  const material = restaurant.tag_material ?? 'steel';
  await auth.supabase.from('tag_orders').insert({
    restaurant_id: restaurantId,
    material,
    quantity,
    status: 'requested',
  });

  // Notify ops. Never let a mail hiccup block the chef.
  await sendEmail({
    to: OPS_INBOX,
    subject: `MESA tag order — ${restaurant.name}`,
    text: [
      `${restaurant.name} just went live.`,
      ``,
      `Slug: ${restaurant.slug}`,
      `City: ${restaurant.city ?? '—'}`,
      `Dishes: ${total}`,
      ``,
      `Tag order: ${quantity} × ${material}`,
      `Live URL: https://mesa.numinalabs.app/r/${restaurant.slug}`,
    ].join('\n'),
  });

  return NextResponse.json({
    ok: true,
    slug: restaurant.slug,
    liveUrl: `https://mesa.numinalabs.app/r/${restaurant.slug}`,
    tagOrder: { quantity, material },
  });
}
