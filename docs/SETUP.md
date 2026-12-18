# What still needs you

The app runs today in demo mode. These are the things only you can switch on, in the order I'd do them.
Each one is behind a single file, so the screens don't change.

## 0. Friends tables (two minutes)

In the Supabase SQL editor, paste and run `server/supabase/migrations/0005_tables.sql`, then `0006_table_plans.sql` (chairs, and the vote on when).
Also run `0007_places.sql`: it lets the server file each menu under its real place (Apple Maps id, address, spot), not just a name.
It adds tables, seats, invite codes and votes, all reachable only through functions that check
the caller sits at the table. Safe to run more than once. Invite links look like `lumesa://join?code=ABC123`.

## 0b. Real restaurants on the map and in To try (ten minutes)

This lets people tap any restaurant on the map ("I'm here", "Add to To try") and find places by
name in To try. It uses Apple's Maps Server API: free, 25,000 calls a day.

1. developer.apple.com → Certificates, IDs & Profiles → **Keys** → **+**. Name it "Lumesa Maps",
   tick **MapKit JS**, Continue, Register. Download the `.p8` file (only possible once) and note the **Key ID**.
2. In Terminal, from the `server` folder (your Team ID is under Membership on developer.apple.com):

   ```
   supabase secrets set APPLE_TEAM_ID=XXXXXXXXXX APPLE_MAPS_KEY_ID=YYYYYYYYYY
   supabase secrets set APPLE_MAPS_PRIVATE_KEY="$(cat ~/Downloads/AuthKey_YYYYYYYYYY.p8)"
   supabase functions deploy places
   ```

Until this is done the app simply shows no restaurant dots and no search suggestions.
If dots don't appear afterwards, look at Edge Functions → places → Logs in Supabase.

## 0c. Notifications (ten minutes)

Two kinds: table news (someone sat down, a place or a day was put up), sent by the server, and
"How was the …?" the day after a meal, which the phone sets for itself.

1. Supabase SQL editor: run `server/supabase/migrations/0008_push.sql`.
2. `cd server && supabase functions deploy notify`
3. Apple needs a push key on the Expo side. Run `eas credentials`, choose iOS, production, then
   "Push Notifications: Manage your Apple Push Notifications Key" and let it create one (it asks for
   your Apple login). If that login fails, make the key by hand: developer.apple.com > Keys > **+**,
   tick **Apple Push Notifications service (APNs)**, download the `.p8`, and upload it in the same
   `eas credentials` menu ("Upload an existing key").
4. Build. The phone asks about notifications the first time someone closes a pick or sets or joins a table.

## 1. Real menu reading (about an hour)

Needs: a free Supabase account and an Anthropic API key.

1. Create a Supabase project at supabase.com. Note its project ref (the letters in its URL).
2. In the Supabase dashboard, open the SQL editor, paste all of `server/supabase/setup.sql` and run it.
   That creates the tables, puts the built features in beta and adds the beta code `lamp`.
   Then run `server/supabase/migrations/0003_accounts.sql` too (accounts, saved menus, stats views).
3. Install the CLI and connect it (run these inside `server/`):
   - `brew install supabase/tap/supabase`
   - `supabase login`
   - `supabase link --project-ref YOUR_PROJECT_REF`
4. Set the secrets:
   - `supabase secrets set ANTHROPIC_API_KEY=...`
   - `supabase secrets set ANTHROPIC_MODEL=claude-haiku-5-5` (the small, cheap model; check Anthropic's docs for the current id)
   - `supabase secrets set MESA_APP_KEY=...` (any long random string, for example from `openssl rand -hex 24`)
5. `supabase functions deploy read-menu --no-verify-jwt`, `supabase functions deploy features --no-verify-jwt`
   and `supabase functions deploy delete-account`
6. Copy `.env.example` to `.env` and fill in `EXPO_PUBLIC_API_URL` (`https://YOUR_PROJECT_REF.supabase.co/functions/v1`)
   and `EXPO_PUBLIC_API_KEY` (the same string as `MESA_APP_KEY`). Restart Expo with `npx expo start -c`.

Be aware:
- `server/supabase/functions/read-menu/index.ts` has **not been run against a live key**. Test it with
  `supabase functions serve` and a real menu photo before trusting it. The prompt will need tuning on real menus.
- As soon as `EXPO_PUBLIC_API_URL` is set, demo mode is off, so sign-in and purchases stop pretending and
  say "not switched on yet" until steps 2 and 3 are done.
- `MESA_APP_KEY` ships inside the app, so it only keeps casual traffic out. Add rate limiting before launch.

## 2. Accounts

### Email sign-in (works now, in Expo Go)
1. In the Supabase SQL editor, run `server/supabase/migrations/0003_accounts.sql`. It lets each person read and
   write only their own profile and visits, and adds the `stats_daily` and `stats_places` views.
2. Supabase dashboard > Authentication > Sign In / Providers > Email: make sure Email is on.
3. Authentication > Emails > Templates > **Magic Link**: replace the body with something like
   `Your Lumesa code is {{ .Token }}`. Without `{{ .Token }}` people get a link instead of a code.
4. Project Settings > API keys: copy the **anon** (or "publishable") key into `.env` as
   `EXPO_PUBLIC_SUPABASE_ANON_KEY`. It is meant to be public; row-level security protects the data.
5. Deploy the delete function: `supabase functions deploy delete-account` (this one keeps the login check on).
6. Restart Expo with `npx expo start -c`.

Supabase's built-in email sender only sends a few emails an hour. Fine for testing; before launch,
connect your own sender (for example Resend) under Authentication > Emails > SMTP Settings.

What signing in does: the taste profile and visits are copied to `profiles` and `visits`
(see `src/services/sync.ts`). Guests are never synced. Deleting the account removes both.

### Sign in with Apple (needs a real build)
1. The App ID `app.numinalabs.lumesa` already has the Sign in with Apple capability (EAS set it on the first build).
2. Supabase > Authentication > Sign In / Providers > **Apple**: turn it on and put `app.numinalabs.lumesa`
   under Client IDs. Nothing else is needed for native iOS sign-in.
3. Add `EXPO_PUBLIC_APPLE_SIGN_IN=on` to the production environment on expo.dev and build again.

**Deleting Apple accounts.** Apple requires that deleting an account also revokes the app's access to the
Apple ID. That needs a key:
1. developer.apple.com > Keys > **+**, name it "Lumesa sign in", tick **Sign in with Apple**, configure it for
   the Lumesa App ID, and download the `.p8` file (you can download it once). Note its Key ID.
2. In Supabase SQL editor run `server/supabase/migrations/0004_apple.sql`.
3. Set the secrets (Team ID is `X6TS4C2ZCT`):
   ```
   supabase secrets set APPLE_TEAM_ID=X6TS4C2ZCT APPLE_KEY_ID=YOUR_KEY_ID APPLE_CLIENT_ID=app.numinalabs.lumesa
   supabase secrets set APPLE_PRIVATE_KEY="$(cat ~/Downloads/AuthKey_YOUR_KEY_ID.p8)"
   ```
4. `supabase functions deploy apple-token` and `supabase functions deploy delete-account`.

### Sign in with Google (needs a real build)
1. console.cloud.google.com: create a project, set up the **OAuth consent screen** (External, app name Lumesa).
2. Credentials > Create credentials > **OAuth client ID**, twice:
   - **Web application** (Supabase uses this one to check sign-ins). Copy its Client ID and Client secret.
   - **iOS**, with bundle ID `app.numinalabs.lumesa`. Copy its Client ID.
3. Supabase > Authentication > Sign In / Providers > **Google**: turn it on, paste the **web** Client ID and secret,
   add the **iOS** Client ID to "Authorized Client IDs", and switch on **Skip nonce checks** (needed for iOS).
4. On expo.dev, production environment: `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`.
   `app.config.ts` adds Google's native setup to the build only when the iOS id is there. Build again.

## 3. Payments (Lumesa+)

The code is in `src/services/purchases.ts` and uses RevenueCat. It only runs in a real build, not Expo Go.

1. **App Store Connect** > your app > Subscriptions: create a group "Lumesa+" with two auto-renewing products,
   for example `lumesa_plus_month` (€5.99) and `lumesa_plus_year` (€39.99). Give both a **7-day free
   introductory offer** (the paywall says "First 7 days free"; `trialDays` in `src/services/config.ts`).
   Under In-App Purchases, add a consumable `lumesa_pack_3` (€3.99) for 3 extra picks.
   You also need the Paid Apps agreement, tax and bank details filled in.
2. **RevenueCat** (free to start): create a project, add the iOS app with bundle id `app.numinalabs.lumesa`
   and connect it to App Store Connect (it walks you through the key).
   - Entitlement: `plus`, with both subscription products attached.
   - Offering: mark one as **current**, with the monthly product in the *Monthly* package, the yearly in the
     *Annual* package, and the consumable in a custom package with the identifier `pack`.
3. Copy RevenueCat's public iOS API key (starts with `appl_`) into the build's environment variables as
   `EXPO_PUBLIC_REVENUECAT_IOS_KEY`.
4. Test with a Sandbox tester (App Store Connect > Users and Access > Sandbox) on a TestFlight build.
5. Server side: run `migrations/0015_payments.sql`, deploy the `revenuecat` function and point RevenueCat's
   webhook at it, so `morning_numbers()` counts payers.

The full click-by-click list is in `docs/payments-checklist.md`.

The app asks the store at start-up whether Lumesa+ is still active, so a cancelled subscription switches
itself off. Purchases are tied to the signed-in account. The student plan (€17.99 a year) still says "opens soon".

## 4. Before submitting to the App Store

- Choose the final name and set `name`, `slug` and `ios.bundleIdentifier` in `app.json`. The bundle identifier is permanent.
- Publish a privacy policy and terms, and put their links in `.env`. Food rules are sensitive data, so say
  clearly what is stored (in version one: on the phone only, unless signed in).
- Replace the placeholder icon in `assets/` if you want something more than the lamp.
- Free picks are counted on the phone, so deleting the app resets them. Apple's DeviceCheck plus the
  `device_picks` table closes that gap; it needs the server.

## Switching features on and off

Every feature outside version one sits behind a switch with three positions:

- `off`: everyone sees a "working on it" page with a skeleton and a line from Lumesa.
- `beta`: only phones that entered a beta code (Settings > Beta) see it, with a Beta badge.
- `on`: everyone sees it.

**Today (demo mode):** the defaults are in `src/services/features.ts`. Change a value there and reload.
The beta code is `lamp`, or whatever you set as `EXPO_PUBLIC_BETA_CODE`.

**Once the server is connected:** run `0002_features.sql`, deploy the `features` function, then edit the
`features` table in the Supabase dashboard. Phones pick up the change the next time the app opens, with no
new release. Add rows to `beta_codes` to invite testers, and set `active` to false to close a code.

## Built as "coming soon" pages

Map, Friends, To try, the shared table with "go halves", the per-cuisine palate tests, inviting a friend for
a free pick, Lumesa Wrapped, and the home-screen widget. The database tables for most of these are already
sketched in `server/supabase/migrations/0001_menus.sql`.

## Known gaps in version one

- The free-text note ("no raw fish, cooked is fine") is saved but not yet used for picking. Turning it into
  rules is a job for the server.
- A re-pick at a place you've been spends a pick, like a scan does.
- "Was I right?" appears on the You tab the next time you open it. A reminder notification comes later.
- Nothing here has been run on a real phone yet. It type-checks, the engine tests pass and it bundles for iOS,
  but animations, camera and layout need your eyes on a device.

## Where to see the numbers

Supabase > Table Editor:
- `stats_daily`: picks per day, right and wrong calls, drinks taken, how many people (signed-in only).
- `stats_places`: every restaurant whose menu was read, with how often.
- `menus`: every menu read, with its dishes. `restaurants`: one row per place.

## Building the app (TestFlight)

Expo Go is for quick testing. TestFlight and the App Store need a real build, made by EAS in the cloud.

1. `npm install -g eas-cli`, then `eas login` with your Expo account.
2. In the project: `eas init` (links it to an Expo project and writes its id into app.json).
3. On expo.dev, open the project > **Environment variables** and add, for both *preview* and *production*:
   `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_API_KEY`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, and later `EXPO_PUBLIC_APPLE_SIGN_IN=on`
   and `EXPO_PUBLIC_REVENUECAT_IOS_KEY`.
   The `.env` file is not uploaded to the build, so the build only knows what is set here.
4. `eas build --platform ios --profile production`. The first time, EAS asks to sign in to your Apple
   Developer account and creates the certificates and the App ID `app.numinalabs.lumesa` for you.
5. `eas submit --platform ios` sends the build to App Store Connect; it appears in TestFlight after processing.

To keep testing in Expo Go, start with `npm start` or `npm run go` (the project now includes
`expo-dev-client`, so plain `npx expo start` would look for a development build instead).

## Lumesa+ switch (the pick limit and the paywall)

The app ships with Lumesa+ **off**: everyone picks freely and nothing in the app mentions paying.
Change it in Supabase (SQL editor) without a new build:

```sql
-- only beta testers see the Lumesa+ page (to test buying):
insert into features (key, state) values ('paywall', 'beta') on conflict (key) do update set state = 'beta';
-- everyone: 2 free picks a month, then the paywall (only after payments are connected and approved by Apple):
insert into features (key, state) values ('paywall', 'on') on conflict (key) do update set state = 'on';
-- back to free for everyone:
update features set state = 'off' where key = 'paywall';
```


## Security patch (8 December 2026)

1. Supabase → SQL editor: run `server/supabase/migrations/0010_security.sql`. It closes two small leaks and adds the counter the server uses to slow down abuse. Safe to run at any time, more than once.
2. Deploy the functions that use the counter (best done after Apple's review, so nothing changes under the reviewer):
   ```
   cd ~/mesa-v1/server && supabase functions deploy read-menu places features notify restaurant-lead
   ```
3. Check that the app key is set on the server: `supabase secrets list` must show `MESA_APP_KEY`. Without it the menu reader answers anyone.
4. In the Anthropic console, set a monthly spend limit on the workspace the key belongs to. That caps the damage whatever else happens.

Limits (per caller unless noted): menu reads 40 an hour and 150 a day, 4,000 a day for everyone together; map searches 900 an hour; beta code tries 20 an hour; table notifications 30 an hour per person; restaurant sign-ups 6 a day.

## Menus ready near you (nearby)

Not live yet. Nothing here runs until you do the steps below, and the app part needs a new build.

What it does: when someone opens Lumesa in an area nobody has been in before, the server picks a
handful of restaurants there (Apple Maps), nearest the middle first, and looks each one's menu up
online (Anthropic web search, then web fetch to open the menu page and the drinks list). It prefers
the dinner menu, skips menus that are out of date or out of season, and saves which meal a menu is
for, so the app can say "Their lunch menu". What it finds is saved as a `web` menu. The Scan tab then
shows "Ready near you". An area is a square of about 2.2 by 1.4 km (a neighbourhood) around the person.

First test (13 December, the old version with 11 by 7 km areas and search only): 2 menus found out of
5, one in Bunnik for "Utrecht centrum", no drinks on either. The changes above came from it.

Turning it on (after `0010_security.sql`, which holds the counter the budget uses):

1. Run `server/supabase/migrations/0011_nearby.sql` and `0013_found_menus.sql` in the SQL editor (both already run on the live project, 13 and 14 December).
2. `supabase functions deploy nearby read-menu places`
3. In the Anthropic Console, check that web search and web fetch are enabled for your organisation (Settings > Privacy).
4. Switch it on for testers, later for everyone:

```sql
update features set state = 'beta' where key = 'nearby';   -- 'on' for everyone, 'off' to stop
```

Cost and the two caps (change with `supabase secrets set NAME=value`):

- `WARM_PER_AREA` (default 5): restaurants looked up per new area. Each lookup is one model call with
  up to 3 searches: roughly 5 to 15 cents, depending on the model.
- `WARM_AREAS_PER_DAY` (default 10): new areas per day for everyone together. Set to 0 to pause
  the looking-up while the list keeps working.

With the defaults the worst case is about 50 lookups a day. Menus that aren't found cost too.

Checking what it found:

```sql
select * from warm_areas order by asked_at desc;
select r.name, m.source_url, jsonb_array_length(m.dishes) dishes, m.scanned_at
  from menus m join restaurants r on r.id = m.restaurant_id where m.source = 'web' order by m.scanned_at desc;
-- a wrong one: delete from menus where id = '...';
```

Branches with the same name share a menu. On the map, a place with no menu of its own borrows the
menu read at another branch when the name is distinct enough (7 letters or more, not a generic word
like "Pizzeria"), one name starts with the other, and the branches are within about 60 km. The card
then says "I read this menu at another ..." and a real scan at that branch replaces it. The list of
generic words is in `distinct_name` in `0011_nearby.sql`.

Know before turning it on for everyone: a menu from a website can be out of date or be the lunch
menu only. The app says so on the row ("From their website. Dishes and prices may have changed.")
and a real scan of that place always replaces it. Not yet run against the live project.
