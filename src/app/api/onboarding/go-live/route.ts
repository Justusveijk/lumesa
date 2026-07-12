import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { jsonError } from '@/lib/api';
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

  // Activate the reviewed menu and go live. This is the write that makes dishes
  // recommendable, so its failure must NOT be silent (Fix Pack 3 §5): if it
  // errors or leaves any dish inactive, we stop and report rather than flipping
  // status to live with an unrecommendable menu.
  const { error: activateErr } = await auth.supabase
    .from('dishes')
    .update({ is_active: true })
    .eq('restaurant_id', restaurantId);
  if (activateErr) {
    return jsonError('Could not activate your menu.', 500, activateErr, 'go-live/activate');
  }
  const { data: stillInactive } = await auth.supabase
    .from('dishes')
    .select('id')
    .eq('restaurant_id', restaurantId)
    .eq('is_active', false);
  if ((stillInactive?.length ?? 0) > 0) {
    return jsonError(
      'Some dishes did not activate. Please try going live again.',
      500,
      { code: 'ACTIVATE_INCOMPLETE', message: `${stillInactive?.length} dish(es) still inactive` },
      'go-live/activate'
    );
  }

  const wentLiveAt = new Date().toISOString();
  const { error: liveErr } = await auth.supabase
    .from('restaurants')
    .update({ status: 'live', went_live_at: wentLiveAt, onboarding_step: 4 })
    .eq('id', restaurantId);
  if (liveErr) {
    return jsonError('Could not go live.', 500, liveErr, 'onboarding/go-live');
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
