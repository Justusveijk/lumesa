import { NextResponse } from 'next/server';
import { requireUser, getUserAndRestaurant } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { ALLERGEN_LABELS, type Allergen } from '@/lib/constants';

// Allergen audit trail export (Fix Pack 3 §1). Returns a print-ready HTML report
// (dish · allergen · present · confirmed by · confirmed at). The chef prints to
// PDF from the browser, so we produce the exact record without a PDF dependency.
export async function GET() {
  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const { restaurant } = await getUserAndRestaurant();
  if (!restaurant) return NextResponse.json({ error: 'No restaurant' }, { status: 403 });

  // RLS scopes both reads to the owner.
  const { data: dishes } = await auth.supabase
    .from('dishes')
    .select('id, name')
    .eq('restaurant_id', restaurant.id);
  const dishName = new Map((dishes ?? []).map((d) => [d.id, d.name]));

  const { data: confirmations } = await auth.supabase
    .from('allergen_confirmations')
    .select('dish_id, allergen, present, confirmed_by, confirmed_at')
    .order('confirmed_at', { ascending: true });

  // Resolve confirmer ids to emails for attributability.
  const admin = getSupabaseAdmin();
  const byIds = [...new Set((confirmations ?? []).map((c) => c.confirmed_by))];
  const emailById = new Map<string, string>();
  await Promise.all(
    byIds.map(async (id) => {
      try {
        const { data } = await admin.auth.admin.getUserById(id);
        emailById.set(id, data.user?.email ?? id);
      } catch {
        emailById.set(id, id);
      }
    })
  );

  const rows = (confirmations ?? [])
    .filter((c) => dishName.has(c.dish_id))
    .map((c) => {
      const when = new Date(c.confirmed_at).toLocaleString('en-GB', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      return `<tr>
        <td>${escapeHtml(dishName.get(c.dish_id) ?? '')}</td>
        <td>${ALLERGEN_LABELS[c.allergen as Allergen] ?? c.allergen}</td>
        <td class="${c.present ? 'yes' : 'no'}">${c.present ? 'Present' : 'Absent'}</td>
        <td>${escapeHtml(emailById.get(c.confirmed_by) ?? '')}</td>
        <td>${when}</td>
      </tr>`;
    })
    .join('');

  const generated = new Date().toLocaleString('en-GB', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8" />
<title>Allergen audit — ${escapeHtml(restaurant.name)}</title>
<style>
  body{font-family:-apple-system,Helvetica,Arial,sans-serif;color:#1A1612;background:#fff;margin:40px;font-size:13px}
  h1{font-family:Georgia,serif;font-weight:600;font-size:24px;margin:0 0 4px}
  .meta{color:#4A4138;margin-bottom:24px}
  table{width:100%;border-collapse:collapse}
  th,td{text-align:left;padding:8px 10px;border-bottom:1px solid rgba(26,22,18,.14)}
  th{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#6B6055}
  td.yes{color:#C0492A;font-weight:600}
  td.no{color:#6B6055}
  .print{margin-bottom:20px}
  button{background:#1A1612;color:#FAF6EC;border:0;border-radius:100px;padding:9px 18px;font-size:13px;cursor:pointer}
  @media print{.print{display:none}body{margin:0}}
</style></head>
<body>
  <div class="print"><button onclick="window.print()">Save as PDF</button></div>
  <h1>Allergen confirmation record</h1>
  <div class="meta">${escapeHtml(restaurant.name)}${
    restaurant.city ? ` · ${escapeHtml(restaurant.city)}` : ''
  } · generated ${generated}</div>
  <table>
    <thead><tr><th>Dish</th><th>Allergen</th><th>Status</th><th>Confirmed by</th><th>Confirmed at</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="5">No confirmations recorded yet.</td></tr>'}</tbody>
  </table>
</body></html>`;

  return new NextResponse(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
