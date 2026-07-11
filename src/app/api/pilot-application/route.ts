import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { rateLimit, clientIp } from '@/lib/ratelimit';

const schema = z.object({
  email: z.string().email(),
  source: z.string().optional(),
});

export async function POST(request: Request) {
  const gate = rateLimit(`pilot:${clientIp(request)}`, 10, 60_000);
  if (!gate.ok) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(gate.retryAfterSeconds) } }
    );
  }

  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'A valid email is required.' }, { status: 400 });
    }

    const { error } = await getSupabaseAdmin().from('pilot_applications').insert({
      email: parsed.data.email,
      source: parsed.data.source ?? 'landing',
    });

    if (error) {
      console.error('Pilot application error:', error);
      return NextResponse.json({ error: 'Could not save your details.' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Pilot application error:', error);
    return NextResponse.json({ error: 'Could not save your details.' }, { status: 500 });
  }
}
