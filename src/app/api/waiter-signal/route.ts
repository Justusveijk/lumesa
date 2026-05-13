import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  try {
    const { restaurantId, quizSessionId, tableIdentifier } = await request.json();

    if (!restaurantId) {
      return NextResponse.json({ error: 'Missing restaurantId' }, { status: 400 });
    }

    const { error } = await getSupabaseAdmin().from('waiter_signals').insert({
      restaurant_id: restaurantId,
      quiz_session_id: quizSessionId || null,
      table_identifier: tableIdentifier || null,
      signal_type: 'ready_to_order',
    });

    if (error) {
      console.error('Waiter signal error:', error);
      return NextResponse.json({ error: 'Failed to send signal' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Waiter signal error:', error);
    return NextResponse.json({ error: 'Failed to send signal' }, { status: 500 });
  }
}
