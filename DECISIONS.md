# DECISIONS.md — Ambiguities resolved during the V1 rebuild

This supersedes the earlier "v2" decisions. The build follows the final MESA V1 spec.

## Stack
- **Next.js 16 + Tailwind v4.** `middleware` is renamed to `proxy` (`src/proxy.ts`).
  `params`/`searchParams`/`cookies()` are async. Tailwind theme is CSS-based
  (`@theme inline` in `globals.css`), no JS config.
- **Fonts:** Fraunces (display), Geist (body), Geist Mono (eyebrows/labels/data), all via
  `next/font/google` variables.

## Data model (spec §5, with two justified additions)
- Schema matches §5 exactly: `restaurants` keyed on `owner_id → auth.users`,
  `dishes` with jsonb `flavour_tags`/`diet_flags`, plus `allergen_confirmations`,
  `pairings`, `quiz_sessions`, `recommendations`, `pilot_applications`, `tag_orders`.
- **Added `dishes.ai_allergens` + `dishes.allergens_confirmed`** — the raw AI allergen
  suggestion (so the review screen is resumable per §9) and a per-dish sign-off flag
  (backs the go-live gate and the review progress line). The confirmed audit trail still
  lives in `allergen_confirmations`.
- **Added `dishes.ingredients` + `ingredient_explanations`** — required by §10's tappable
  ingredient tooltips (cached per ingredient per restaurant). Not in §5's list but §10
  needs them.
- **Added `restaurants.onboarding_step`** — DB-persisted progress so a chef can resume (§9).

## Security / RLS (spec §3)
- Owner policies (`owner_id = auth.uid()`, joined through restaurant/dish) on the tenant
  tables. Diner/PII tables (`quiz_sessions`, `recommendations`, `pilot_applications`,
  `ingredient_explanations`, `tag_orders`) have **no anon policies** — the server reaches
  them via the service role only, so the anon key can never read across tenants.
- The diner flow reads restaurant + active dishes server-side via the service role
  (`/r/[slug]` and `/api/recommend`), never exposing broad table reads to the anon key.
- `/api/recommend`, `/api/menu/parse`, `/api/ingredient/define`, `/api/pilot-application`
  are per-IP rate limited (in-memory, `src/lib/ratelimit.ts`).

## Auth (spec §7)
- Magic link via `@supabase/ssr`. `/login` sends a link to `/auth/callback`, which
  exchanges the code (or token_hash) for a session. `src/proxy.ts` gates `/dashboard` and
  `/onboarding`; the dashboard layout additionally redirects onboarding-status users to
  `/onboarding`, and `/onboarding` redirects live restaurants to `/dashboard`.

## Menu parsing (spec §9)
- Uploaded files go to the private `menus/` bucket; parsing uses Haiku 4.5 (vision) with a
  strict-JSON prompt. Output is zod-validated; malformed dishes are kept but flagged
  `parse_confidence='low'` rather than crashing. All 14 EU allergens are returned with a
  per-allergen confidence; low-confidence ones sort to the top of the review grid.
- HEIC uploads are accepted in the dropzone but skipped at parse (the vision model can't
  read HEIC directly); the user is told to use JPG/PNG/PDF. No native image dep added.

## Recommendations (spec §10) — safety critical
- **Hard filter first, absolute.** Only `is_active` AND `allergens_confirmed` food dishes
  are eligible. Any dish whose confirmed-present allergens intersect the diner's avoided
  set is excluded; requested diets must be positively satisfied. Flavour scoring only
  ranks what is already safe. Haiku ranks the safe top-8 into three, with a deterministic
  fallback if the model misbehaves — it never sees an unsafe dish.
- **Honest fallback:** fewer than three safe dishes returns only what is safe, never padded.

## §12 features NOT built
- Waiter signal, insights cron, and Stripe were removed (tables, routes, libs, and the
  `stripe` dependency). No dead buttons or placeholder screens for deferred features.

## Reporting (spec §11)
- Today + Reports are server-computed on request (no cron). "Pairing rate/attach" measures
  the share of served recommendations that included a pairing (V1 has no ordering/POS, so
  actual uptake is not measurable — this is the honest available proxy).

## Retention
- `quiz_sessions` store no PII; a 90-day purge statement is noted in `0001_init.sql`
  (no cron in V1).
