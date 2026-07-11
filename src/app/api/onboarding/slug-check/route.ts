import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase/admin';

// Live slug uniqueness for step 1. Slugs are globally unique, so we check with
// the service role (an owner's authed client cannot see other tenants' slugs).
// Excludes the caller's own restaurant so editing back to your own slug is fine.
export async function GET(request: Request) {
  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const url = new URL(request.url);
  const slug = (url.searchParams.get('slug') ?? '').trim().toLowerCase();
  const selfId = url.searchParams.get('id');

  if (!/^[a-z0-9-]{2,60}$/.test(slug)) {
    return NextResponse.json({ available: false, reason: 'invalid' });
  }

  let query = getSupabaseAdmin().from('restaurants').select('id').eq('slug', slug);
  if (selfId) query = query.neq('id', selfId);
  const { data } = await query.limit(1);

  return NextResponse.json({ available: (data?.length ?? 0) === 0 });
}
