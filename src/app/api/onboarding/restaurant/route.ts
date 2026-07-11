import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { TAG_MATERIALS } from '@/lib/constants';

const schema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1).max(120),
  address: z.string().max(200).optional().nullable(),
  city: z.string().max(120).optional().nullable(),
  cuisine: z.string().max(60).optional().nullable(),
  table_count: z.number().int().min(1).max(2000).optional().nullable(),
  tag_material: z.enum(TAG_MATERIALS.map((m) => m.key) as [string, ...string[]]).optional().nullable(),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, 'Lowercase letters, numbers and hyphens only'),
});

// Step 1 — create or update the chef's restaurant. Authed client so RLS sets
// and enforces owner_id = auth.uid(). Advances onboarding to step 2.
export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid details' },
      { status: 400 }
    );
  }
  const d = parsed.data;

  const values = {
    name: d.name,
    address: d.address ?? null,
    city: d.city ?? null,
    cuisine: d.cuisine ?? null,
    table_count: d.table_count ?? null,
    tag_material: d.tag_material ?? null,
    slug: d.slug,
  };

  try {
    if (d.id) {
      const { data, error } = await auth.supabase
        .from('restaurants')
        .update({ ...values, onboarding_step: 2 })
        .eq('id', d.id)
        .select('id, slug')
        .single();
      if (error) throw error;
      return NextResponse.json({ id: data.id, slug: data.slug });
    }

    const { data, error } = await auth.supabase
      .from('restaurants')
      .insert({
        ...values,
        owner_id: auth.user.id,
        status: 'onboarding',
        onboarding_step: 2,
      })
      .select('id, slug')
      .single();
    if (error) throw error;
    return NextResponse.json({ id: data.id, slug: data.slug });
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === '23505') {
      return NextResponse.json(
        { error: 'That web address is taken. Try another.' },
        { status: 409 }
      );
    }
    console.error('Restaurant upsert error:', err);
    return NextResponse.json({ error: 'Could not save your restaurant.' }, { status: 500 });
  }
}
