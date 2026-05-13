# DECISIONS.md — Ambiguities resolved during build

## Stack adaptations
- **Next.js 16 + Tailwind v4**: The scaffold generated Next.js 16 with Tailwind v4 (CSS-based config, no `tailwind.config.ts`). All theme tokens are defined via `@theme inline` in `globals.css` instead of a JS config file.
- **Fraunces font**: Uses `variable` mode with CSS variable `--font-fraunces` since Tailwind v4 expects CSS custom properties for font families.

## Quiz flow
- **Session storage for results**: Quiz answers are sent to `/api/recommend`, and recommendations are stored in `sessionStorage` to pass to the results page. This avoids URL-based state for complex objects while keeping the flow simple and linkable.
- **Quiz branching**: Drinks-only flow gets 2 questions (style + alcohol preference). Dinner/both flow gets 3 questions (hunger + vibe + avoid). This matches the spec.

## Onboarding
- **Restaurant creation via API route**: `/api/onboarding/create` creates both the restaurant and owner record. In production, this should be gated behind auth. For the pilot/demo phase, it is open.
- **Slug generation**: Auto-generated from restaurant name via lowercase + hyphenation. Collision is caught by the unique constraint.

## Menu parsing
- **PDF support**: Uses Anthropic's document vision capability (base64 PDF). Images use standard image vision. Text is sent directly.
- **Haiku model**: Using `claude-haiku-4-5-20251001` as specified for all AI calls (parsing, reasoning, ingredient definitions).

## Matching engine
- **Dietary filtering**: Simplified to a conflict map approach. "Vegetarian" filters out dishes tagged with `contains_pork` or `contains_seafood`. "Vegan" additionally filters `dairy`. This is good enough for v1; more nuanced filtering can come when real menus expose edge cases.
- **Scoring**: Vibe-to-flavour mapping gives +2 per match, hunger fit gives +1. Top 5 candidates returned, top 3 shown with AI reasoning.

## Ingredient definitions
- **Caching**: Definitions are cached in `ingredient_definitions` table keyed by lowercase ingredient name. Cache is permanent (no TTL) since culinary definitions don't change.

## Brand
- **Paper grain z-index**: Set to `z-50` to sit above content but below modals. The grain is `pointer-events: none` so it doesn't block interaction.
- **No dark mode**: The brand spec is explicitly warm/cream. No dark mode toggle.

## Phase 2+ placeholders
- **Dashboard**: Stub page with placeholder stat cards. Full dashboard (menu editing, insights, signals) deferred to Phase 2 per spec.
- **Stripe**: Lib created but no checkout page built. Stripe webhook route directory exists but is empty. Deferred to Phase 3.
- **Insights compute**: Logic written in `lib/insights.ts` but no cron route wired yet. Deferred to Phase 2.

## Demo data
- **Demo Bistro**: Seeded with a realistic 15-item menu covering starters, mains, desserts, wines, cocktails, and a non-alcoholic option. Flavour tags, dietary tags, and ingredients are all populated for a complete demo experience.
