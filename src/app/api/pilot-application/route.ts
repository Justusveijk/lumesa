import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { restaurant_name, contact_email, contact_name, phone, city } = body;

    if (!restaurant_name || !contact_email) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const { error } = await getSupabaseAdmin().from('pilot_applications').insert({
      restaurant_name,
      contact_email,
      contact_name: contact_name || null,
      phone: phone || null,
      city: city || null,
    });

    if (error) {
      console.error('Pilot application error:', error);
      return NextResponse.json({ error: 'Failed to submit application' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Pilot application error:', error);
    return NextResponse.json({ error: 'Failed to submit application' }, { status: 500 });
  }
}
