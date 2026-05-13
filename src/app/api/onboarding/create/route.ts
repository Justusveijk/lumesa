import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  try {
    const { name, email, address, slug } = await request.json();

    if (!name || !email || !slug) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const { data: restaurant, error } = await getSupabaseAdmin()
      .from('restaurants')
      .insert({
        name,
        slug,
        owner_email: email,
        address: address || null,
        subscription_status: 'trial',
        pilot_until: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString(),
      })
      .select('id')
      .single();

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json({ error: 'A restaurant with this name already exists' }, { status: 409 });
      }
      console.error('Create restaurant error:', error);
      return NextResponse.json({ error: 'Failed to create restaurant' }, { status: 500 });
    }

    // Create owner record
    await getSupabaseAdmin().from('owners').insert({
      email,
      restaurant_id: restaurant.id,
      role: 'owner',
    });

    return NextResponse.json({ restaurantId: restaurant.id });
  } catch (error) {
    console.error('Onboarding create error:', error);
    return NextResponse.json({ error: 'Failed to create restaurant' }, { status: 500 });
  }
}
