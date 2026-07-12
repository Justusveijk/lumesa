import { NextResponse } from 'next/server';
import { parseMenu, type ParseSource } from '@/lib/parsing';
import { requireUser } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { rateLimit, clientIp } from '@/lib/ratelimit';

export const maxDuration = 60;

const VISION_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

// Parses uploaded menu files (photos or one PDF), keeps a copy in the private
// menus/ bucket, and inserts the dishes inactive for the chef to review.
// Streams ND-JSON progress events (Fix Pack 3 §4) so the UI can show real,
// movement-based stages driven by the actual work rather than a fake timer.
export async function POST(request: Request) {
  const gate = rateLimit(`parse:${clientIp(request)}`, 8, 60_000);
  if (!gate.ok) {
    return NextResponse.json(
      { error: 'Too many uploads. Please wait a moment.' },
      { status: 429, headers: { 'Retry-After': String(gate.retryAfterSeconds) } }
    );
  }

  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const form = await request.formData();
  const restaurantId = form.get('restaurantId') as string | null;
  const files = form.getAll('files').filter((f): f is File => f instanceof File);
  const pastedText = (form.get('text') as string | null)?.trim();

  if (!restaurantId) {
    return NextResponse.json({ error: 'Missing restaurantId' }, { status: 400 });
  }

  // Ownership check via the authed client — RLS returns the row only if owned.
  const { data: restaurant } = await auth.supabase
    .from('restaurants')
    .select('id')
    .eq('id', restaurantId)
    .maybeSingle();
  if (!restaurant) {
    return NextResponse.json({ error: 'Restaurant not found' }, { status: 403 });
  }

  const admin = getSupabaseAdmin();
  const sources: ParseSource[] = [];
  const skipped: string[] = [];

  if (pastedText) sources.push({ kind: 'text', text: pastedText });

  for (const file of files) {
    const bytes = Buffer.from(await file.arrayBuffer());
    // Keep a copy in the private bucket for the record (best-effort).
    await admin.storage
      .from('menus')
      .upload(`${restaurantId}/${Date.now()}-${file.name}`, bytes, {
        contentType: file.type || 'application/octet-stream',
        upsert: false,
      })
      .catch(() => undefined);

    const base64 = bytes.toString('base64');
    if (file.type === 'application/pdf') {
      sources.push({ kind: 'pdf', base64 });
    } else if (VISION_IMAGE_TYPES.includes(file.type)) {
      sources.push({ kind: 'image', base64, mediaType: file.type });
    } else {
      skipped.push(file.name);
    }
  }

  if (sources.length === 0) {
    return NextResponse.json(
      {
        error:
          skipped.length > 0
            ? 'Those photos are in a format we cannot read yet (for example HEIC). Please upload JPG, PNG or a PDF.'
            : 'No menu provided.',
      },
      { status: 400 }
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: Record<string, unknown>) =>
        controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));

      try {
        send({ stage: 'reading' });
        const parsed = await parseMenu(sources);

        if (parsed.length === 0) {
          send({
            stage: 'error',
            error: 'We could not read any dishes. Try a clearer photo or a PDF.',
          });
          controller.close();
          return;
        }

        send({ stage: 'found', count: parsed.length });
        send({ stage: 'checking' });

        const rows = parsed.map((d, i) => ({
          restaurant_id: restaurantId,
          name: d.name,
          description: d.description,
          price: d.price,
          category: d.category,
          flavour_tags: d.flavour_tags,
          diet_flags: d.diet_flags,
          ingredients: d.ingredients,
          ai_allergens: d.ai_allergens,
          parse_confidence: d.parse_confidence,
          is_active: false,
          allergens_confirmed: false,
          sort_order: i,
        }));

        send({ stage: 'saving' });
        const { data: inserted, error } = await auth.supabase
          .from('dishes')
          .insert(rows)
          .select('id, name, category');
        if (error) {
          console.error('Dish insert error:', error);
          send({ stage: 'error', error: 'Could not save the dishes.' });
          controller.close();
          return;
        }

        // Resolve AI pairing suggestions (drink names) to drink dish ids.
        const nameToId = new Map<string, string>();
        (inserted ?? []).forEach((row) => nameToId.set(row.name.trim().toLowerCase(), row.id));
        const pairingRows: { dish_id: string; drink_dish_id: string }[] = [];
        parsed.forEach((d) => {
          const dishId = inserted?.find((r) => r.name === d.name)?.id;
          if (!dishId) return;
          for (const drinkName of d.pairings) {
            const drinkId = nameToId.get(drinkName.trim().toLowerCase());
            if (drinkId && drinkId !== dishId) {
              pairingRows.push({ dish_id: dishId, drink_dish_id: drinkId });
            }
          }
        });
        if (pairingRows.length > 0) {
          await auth.supabase.from('pairings').insert(pairingRows);
        }

        send({ stage: 'done', inserted: inserted?.length ?? 0, skipped });
        controller.close();
      } catch (err) {
        console.error('Menu parse error:', err);
        send({ stage: 'error', error: 'Failed to parse the menu.' });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
