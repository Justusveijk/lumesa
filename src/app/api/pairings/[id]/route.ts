import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';

// Remove a pairing. RLS scopes deletion to the owner's dishes.
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const { id } = await params;
  const { error } = await auth.supabase.from('pairings').delete().eq('id', id);
  if (error) {
    return NextResponse.json({ error: 'Could not remove the pairing.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
