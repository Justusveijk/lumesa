import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { TAG_MATERIALS } from '@/lib/constants';

const schema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(120).optional(),
  address: z.string().max(200).nullable().optional(),
  city: z.string().max(120).nullable().optional(),
  cuisine: z.string().max(60).nullable().optional(),
  table_count: z.number().int().min(1).max(2000).nullable().optional(),
  tag_material: z.enum(TAG_MATERIALS.map((m) => m.key) as [string, ...string[]]).optional(),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/)
    .optional(),
});

// Update restaurant details from Settings (spec §11) without disturbing status
// or onboarding progress. RLS scopes to the owner.
export async function PATCH(request: Request) {
  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid details' }, { status: 400 });
  }
  const { id, ...fields } = parsed.data;

  try {
    const { error } = await auth.supabase.from('restaurants').update(fields).eq('id', id);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    if ((err as { code?: string })?.code === '23505') {
      return NextResponse.json({ error: 'That web address is taken.' }, { status: 409 });
    }
    console.error('Settings update error:', err);
    return NextResponse.json({ error: 'Could not save.' }, { status: 500 });
  }
}
