import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { jsonError } from '@/lib/api';
import { EU_ALLERGENS } from '@/lib/constants';
import type { AiAllergens } from '@/types/db';

const schema = z.object({
  // final present-state per allergen, as signed off by the chef
  present: z.record(z.string(), z.boolean()),
});

// The chef's explicit allergen sign-off (spec §9 — the NVWA audit trail).
// Writes one allergen_confirmations row per allergen recording ai_suggested vs
// the final chef decision, who signed and when; flips allergens_confirmed true.
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const { id: dishId } = await params;
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid confirmation' }, { status: 400 });
  }

  // Confirm the dish is owned (RLS returns it only if so) and read the AI
  // suggestion to record ai_suggested per allergen.
  const { data: dish } = await auth.supabase
    .from('dishes')
    .select('id, ai_allergens')
    .eq('id', dishId)
    .maybeSingle();
  if (!dish) return NextResponse.json({ error: 'Dish not found' }, { status: 403 });

  const ai = (dish.ai_allergens ?? {}) as AiAllergens;
  const rows = EU_ALLERGENS.map((allergen) => ({
    dish_id: dishId,
    allergen,
    present: parsed.data.present[allergen] === true,
    ai_suggested: ai[allergen]?.present === true,
    confirmed_by: auth.user.id,
    confirmed_at: new Date().toISOString(),
  }));

  // Re-confirmation overwrites the prior sign-off (spec: editing voids, then
  // re-requires confirmation). Upsert on the (dish_id, allergen) unique key.
  const { error: confErr } = await auth.supabase
    .from('allergen_confirmations')
    .upsert(rows, { onConflict: 'dish_id,allergen' });
  if (confErr) {
    return jsonError('Could not save the sign-off.', 500, confErr, 'dishes/confirm');
  }

  const { error: flagErr } = await auth.supabase
    .from('dishes')
    .update({ allergens_confirmed: true })
    .eq('id', dishId);
  if (flagErr) {
    return NextResponse.json({ error: 'Could not save the sign-off.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

// Void a dish's sign-off by DELETING its confirmation rows. Because "confirmed"
// is derived from the presence of these rows (and a DB trigger keeps
// dishes.allergens_confirmed in step), deleting them is the single, consistent
// way to make a dish unconfirmed again after the chef edits an allergen.
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const { id: dishId } = await params;
  const { error } = await auth.supabase
    .from('allergen_confirmations')
    .delete()
    .eq('dish_id', dishId);
  if (error) {
    return jsonError('Could not void the sign-off.', 500, error, 'dishes/confirm/void');
  }
  // Belt-and-suspenders in case the trigger migration is not applied.
  await auth.supabase.from('dishes').update({ allergens_confirmed: false }).eq('id', dishId);
  return NextResponse.json({ ok: true });
}
