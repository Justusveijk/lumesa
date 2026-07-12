# MESA

Two-sided restaurant product. **MESA** (diner-facing): tap an NFC tag, answer three
steps, get three ranked dishes with drink pairings. **MESAi** (restaurant-facing):
onboard a menu via AI, confirm allergens (chef sign-off = NVWA audit trail), read reports.

Next.js 16 (App Router, Turbopack) · TypeScript · Tailwind v4 · Supabase · Anthropic · Resend · Vercel.

> This is **Next.js 16**, not 14. `middleware` is renamed to `proxy` (`src/proxy.ts`);
> `params`, `searchParams`, `cookies()`, `headers()` are async. See `AGENTS.md`.

## Local development

```bash
pnpm install
pnpm dev            # http://localhost:3000
```

`.env.local` holds the five keys (gitignored). Secret keys
(`SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`, `RESEND_API_KEY`) are server-only;
never prefix them with `NEXT_PUBLIC_`.

## Database

Migrations live in `supabase/migrations/`:

- `0001_init.sql` — full schema (spec §5) + RLS + the private `menus/` storage bucket.
- `0002_seed_demo.sql` — a live **Demo Bistro** at `/r/demo-bistro`.

Apply them with the Supabase CLI (or paste into the SQL editor). Against a **local**
stack:

```bash
supabase start          # needs Docker
supabase db reset       # applies 0001 then 0002
```

Against the remote project, `supabase db push` (⚠️ `0001` begins with
`drop table if exists … cascade` — only run on the intended empty/rebuildable DB).

### Supabase auth config (magic link)

In the Supabase dashboard → Authentication → URL Configuration, add the app origin as
**Site URL** and add `<origin>/auth/callback` to **Redirect URLs** (both localhost and
`https://mesa.numinalabs.app`). The magic-link email lands on `/auth/callback`, which
exchanges the code/token for a session.

### Branded magic-link email (Resend SMTP)

Send auth emails from the MESA domain via Resend:

1. Supabase → Authentication → **SMTP Settings** → enable custom SMTP:
   - Host `smtp.resend.com`, Port `465`
   - Username `resend`, Password = your **Resend API key**
   - Sender email `justus@numinalabs.app`, sender name `MESA`
2. Supabase → Authentication → **Email Templates → Magic Link**:
   - Subject: `Your sign-in link`
   - Body: paste the contents of [`emails/magic-link.html`](emails/magic-link.html).
     It uses both `{{ .ConfirmationURL }}` (the link) and `{{ .Token }}` (the
     6-digit code). **Re-paste this template whenever `emails/magic-link.html`
     changes** — the code path exists so Microsoft Exchange/Outlook users, whose
     SafeLinks prefetch and consume the one-time link, can still sign in by
     entering the code on `/login`.

## Deploy

Pushing to `main` deploys to production (`mesa.numinalabs.app`) via Vercel. Vercel
detects pnpm from `pnpm-lock.yaml`. Current work is on the **`mesa-v1-rebuild`** branch,
unpushed — review, then merge/push when ready.

## Manual QA checklist (spec §13.8)

Once the migrations are applied:

1. `/r/demo-bistro` renders; the quiz returns three recommendations.
2. **Honest fallback**: on the demo menu, avoid enough allergens (e.g. gluten + milk +
   fish + molluscs + nuts) that fewer than three safe dishes remain — the UI must say so
   plainly and show only safe dishes, never pad with unsafe ones.
3. **RLS probe**: sign in as a second account and confirm you cannot read the first
   restaurant's dishes.
4. 360px width, keyboard-only navigation (2px terracotta focus), reduced motion.
5. No secret is exposed to the client; `.env.local` stays gitignored.

## Architecture notes

See `DECISIONS.md` for the resolved ambiguities and `AGENTS.md` for the Next 16 caveats.
