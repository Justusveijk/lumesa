import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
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
    console.error('Allergen confirm error:', confErr);
    return NextResponse.json({ error: 'Could not save the sign-off.' }, { status: 500 });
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
