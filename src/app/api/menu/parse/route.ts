import { NextResponse } from 'next/server';
import { parseOneSource, type ParseSource } from '@/lib/parsing';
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
  const labeled: { src: ParseSource; label: string }[] = [];
  const skipped: string[] = [];

  if (pastedText) labeled.push({ src: { kind: 'text', text: pastedText }, label: 'pasted text' });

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
      labeled.push({ src: { kind: 'pdf', base64 }, label: file.name });
    } else if (VISION_IMAGE_TYPES.includes(file.type)) {
      labeled.push({ src: { kind: 'image', base64, mediaType: file.type }, label: file.name });
    } else {
      skipped.push(file.name);
    }
  }

  if (labeled.length === 0) {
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
        // Parse each source in parallel; emit progress as each completes so a
        // slow parse never looks dead (A5). Never-zero: a source that fails
        // structured parse falls back to draft dishes inside parseOneSource.
        send({ stage: 'start', total: labeled.length });
        let done = 0;
        const results = await Promise.all(
          labeled.map(async ({ src, label }) => {
            const r = await parseOneSource(src, label);
            done += 1;
            send({ stage: 'image', index: done, total: labeled.length, found: r.dishes.length, label });
            return { ...r, label };
          })
        );

        // Merge + dedupe by dish name (a website carousel repeats a dish across
        // pages; a board and a text page may overlap).
        const seen = new Set<string>();
        const parsed = results
          .flatMap((r) => r.dishes)
          .filter((d) => {
            const key = d.name.trim().toLowerCase();
            if (!key || seen.has(key)) return false;
            seen.add(key);
            return true;
          });
        const unreadable = results.filter((r) => !r.readable).map((r) => r.label);

        if (parsed.length === 0) {
          // Even text extraction failed for everything — honest, named error.
          send({
            stage: 'error',
            error:
              unreadable.length > 0
                ? `We could not read: ${unreadable.join(', ')}. Try clearer photos, a PDF, or paste the text.`
                : 'We could not read any dishes. Try a clearer photo or a PDF.',
          });
          controller.close();
          return;
        }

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
          console.error(`[parse] insert FAILED for restaurant ${restaurantId}:`, error);
          send({
            stage: 'error',
            error:
              process.env.NODE_ENV !== 'production'
                ? `Could not save the dishes — ${error.message} (${error.code})`
                : 'Could not save the dishes.',
          });
          controller.close();
          return;
        }
        console.log(`[parse] inserted ${inserted?.length ?? 0} dishes for restaurant ${restaurantId}`);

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

        send({ stage: 'done', inserted: inserted?.length ?? 0, skipped, unreadable });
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
