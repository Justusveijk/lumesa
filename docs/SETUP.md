# What still needs you

The app runs today in demo mode. These are the things only you can switch on, in the order I'd do them.
Each one is behind a single file, so the screens don't change.

## 1. Real menu reading (about an hour)

Needs: a free Supabase account and an Anthropic API key.

1. Create a Supabase project at supabase.com. Note its project ref (the letters in its URL).
2. In the Supabase dashboard, open the SQL editor, paste all of `server/supabase/setup.sql` and run it.
   That creates the tables, puts the built features in beta and adds the beta code `lamp`.
3. Install the CLI and connect it (run these inside `server/`):
   - `brew install supabase/tap/supabase`
   - `supabase login`
   - `supabase link --project-ref YOUR_PROJECT_REF`
4. Set the secrets:
   - `supabase secrets set ANTHROPIC_API_KEY=...`
   - `supabase secrets set ANTHROPIC_MODEL=claude-haiku-5-5` (the small, cheap model; check Anthropic's docs for the current id)
   - `supabase secrets set MESA_APP_KEY=...` (any long random string, for example from `openssl rand -hex 24`)
5. `supabase functions deploy read-menu --no-verify-jwt` and `supabase functions deploy features --no-verify-jwt`
6. Copy `.env.example` to `.env` and fill in `EXPO_PUBLIC_API_URL` (`https://YOUR_PROJECT_REF.supabase.co/functions/v1`)
   and `EXPO_PUBLIC_API_KEY` (the same string as `MESA_APP_KEY`). Restart Expo with `npx expo start -c`.

Be aware:
- `server/supabase/functions/read-menu/index.ts` has **not been run against a live key**. Test it with
  `supabase functions serve` and a real menu photo before trusting it. The prompt will need tuning on real menus.
- As soon as `EXPO_PUBLIC_API_URL` is set, demo mode is off, so sign-in and purchases stop pretending and
  say "not switched on yet" until steps 2 and 3 are done.
- `MESA_APP_KEY` ships inside the app, so it only keeps casual traffic out. Add rate limiting before launch.

## 2. Accounts (half a day)

Needs: Apple Developer account, a Google Cloud OAuth client, Supabase Auth.

- Replace `notConnected` in `src/services/auth.ts` with a version that calls Supabase Auth.
  Apple sign-in uses `expo-apple-authentication`; Google uses `@react-native-google-signin/google-signin`.
- Both need a development build (`eas build --profile development`). They don't work in Expo Go.
- `deleteAccount` must delete the user and their rows on the server. Apple rejects apps without it.
- When signed in, copy the taste profile to the `profiles` table so it follows people to a new phone.

## 3. Payments (half a day, plus Apple's review of the products)

Needs: App Store Connect products and a RevenueCat account.

- Create three products: MESA+ yearly (€39.99), MESA+ monthly (€5.99), a student yearly plan (€17.99) and a consumable pack of 3 picks (€3.99).
- Give both subscriptions a 7-day free introductory offer. The app says "First 7 days free", so the store must match (`trialDays` in `src/services/config.ts`).
- Everyone gets 2 free picks each calendar month (`freePicksPerMonth`).
- Replace `notConnected` in `src/services/purchases.ts` with a version that calls `react-native-purchases`.
  `products()` should return the store's localised prices; the paywall already shows them.
- Guests can't buy: the paywall sends them to log in first. That's already built.
- Student pricing (€14.99 a year) is a button that says "opens soon". It needs a verified student email
  and an introductory or promotional offer in App Store Connect.

## 4. Before submitting to the App Store

- Choose the final name and set `name`, `slug` and `ios.bundleIdentifier` in `app.json`. The bundle identifier is permanent.
- Publish a privacy policy and terms, and put their links in `.env`. Food rules are sensitive data, so say
  clearly what is stored (in version one: on the phone only, unless signed in).
- Replace the placeholder icon in `assets/` if you want something more than the lamp.
- Free picks are counted on the phone, so deleting the app resets them. Apple's DeviceCheck plus the
  `device_picks` table closes that gap; it needs the server.

## Switching features on and off

Every feature outside version one sits behind a switch with three positions:

- `off`: everyone sees a "working on it" page with a skeleton and a line from MESA.
- `beta`: only phones that entered a beta code (Settings > Beta) see it, with a Beta badge.
- `on`: everyone sees it.

**Today (demo mode):** the defaults are in `src/services/features.ts`. Change a value there and reload.
The beta code is `lamp`, or whatever you set as `EXPO_PUBLIC_BETA_CODE`.

**Once the server is connected:** run `0002_features.sql`, deploy the `features` function, then edit the
`features` table in the Supabase dashboard. Phones pick up the change the next time the app opens, with no
new release. Add rows to `beta_codes` to invite testers, and set `active` to false to close a code.

## Built as "coming soon" pages

Map, Friends, To try, the shared table with "go halves", the per-cuisine palate tests, inviting a friend for
a free pick, MESA Wrapped, and the home-screen widget. The database tables for most of these are already
sketched in `server/supabase/migrations/0001_menus.sql`.

## Known gaps in version one

- The free-text note ("no raw fish, cooked is fine") is saved but not yet used for picking. Turning it into
  rules is a job for the server.
- A re-pick at a place you've been spends a pick, like a scan does.
- "Was I right?" appears on the You tab the next time you open it. A reminder notification comes later.
- Nothing here has been run on a real phone yet. It type-checks, the engine tests pass and it bundles for iOS,
  but animations, camera and layout need your eyes on a device.
