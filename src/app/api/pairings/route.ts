import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';

const schema = z.object({
  dish_id: z.string().uuid(),
  drink_dish_id: z.string().uuid(),
  note: z.string().max(300).optional().nullable(),
});

// Add a pairing (review + dashboard). RLS ensures both dishes are the owner's.
export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: 'Invalid pairing' }, { status: 400 });
  if (parsed.data.dish_id === parsed.data.drink_dish_id) {
    return NextResponse.json({ error: 'A dish cannot pair with itself.' }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from('pairings')
    .insert({
      dish_id: parsed.data.dish_id,
      drink_dish_id: parsed.data.drink_dish_id,
      note: parsed.data.note ?? null,
    })
    .select('*')
    .single();

  if (error) {
    console.error('Add pairing error:', error);
    return NextResponse.json({ error: 'Could not add the pairing.' }, { status: 500 });
  }
  return NextResponse.json({ pairing: data });
}
