import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';

const schema = z.object({ id: z.string().uuid(), step: z.number().int().min(1).max(4) });

// Persists the current onboarding step so a chef can close the laptop and
// resume where they left off (spec §9). RLS scopes the update to their row.
export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid step' }, { status: 400 });
  }

  const { error } = await auth.supabase
    .from('restaurants')
    .update({ onboarding_step: parsed.data.step })
    .eq('id', parsed.data.id);
  if (error) {
    return NextResponse.json({ error: 'Could not save progress.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
