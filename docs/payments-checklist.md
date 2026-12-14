# Payments: what Justus does, step by step

Lumesa+ is sold through Apple. RevenueCat keeps track of who has paid. Supabase keeps a copy so the
morning numbers can count payers. The app code is ready and sits behind the `paywall` switch, which
stays **off** until the last step.

**Time needed:** about 1.5 hours of clicking, plus waiting for Apple. The Paid Apps agreement can take
a few days to be approved, so do part A first. Nothing in parts A to C charges anyone or changes the app.

Names used everywhere (use these exactly, the app and the webhook rely on them):

| What | Name |
| --- | --- |
| Bundle id | `app.numinalabs.lumesa` |
| Subscription group | `Lumesa+` |
| Monthly subscription | `lumesa_plus_month`, €5.99, 7 days free |
| Yearly subscription | `lumesa_plus_year`, €39.99, 7 days free |
| 3 extra picks (consumable) | `lumesa_pack_3`, €3.99 |
| RevenueCat entitlement | `plus` |
| RevenueCat pack package | `pack` |

Both subscriptions need the 7-day trial, because the paywall says "First 7 days free" on both
(`trialDays` in `src/services/config.ts`).

---

## A. App Store Connect (about 40 minutes, then a few days' wait)

1. [ ] **Business → Agreements:** accept the **Paid Apps** agreement.
2. [ ] **Business → Banking:** add the IBAN Apple should pay into.
3. [ ] **Business → Tax:** fill in the tax forms (the Dutch/EU one and the US W-8BEN-E for Numina Labs).
   Wait until the agreement shows **Active** before testing purchases; until then the store returns no products.
4. [ ] **Apps → Lumesa → Monetization → Subscriptions:** create the group `Lumesa+`.
5. [ ] In that group, add `lumesa_plus_month`: duration 1 month, price €5.99, a display name ("Lumesa+ monthly")
   and description, and a review screenshot (a screenshot of the Lumesa+ page is fine).
6. [ ] Add `lumesa_plus_year` the same way: duration 1 year, €39.99.
7. [ ] On each of the two: **Subscription Prices → Introductory Offers → +**: Free, 1 week, all countries.
8. [ ] **Monetization → In-App Purchases → +**: type **Consumable**, product id `lumesa_pack_3`, €3.99,
   display name "3 more picks", review screenshot.
9. [ ] **Users and Access → Integrations → In-App Purchase → Generate In-App Purchase Key.** Name it
   "RevenueCat". Download the `.p8` file (only once possible, keep the original file name) and copy the **Issuer ID**.
10. [ ] **Users and Access → Sandbox → Test Accounts → +**: make one sandbox tester with an email you don't
    use for a real Apple ID (a `+sandbox` address works).

## B. RevenueCat (about 25 minutes, free)

1. [ ] Make an account at revenuecat.com and a project called **Lumesa**.
2. [ ] **Apps → + New → App Store**: name Lumesa, bundle id `app.numinalabs.lumesa`.
3. [ ] In that app, **In-app purchase key configuration**: upload the `.p8` from A9 and paste the Issuer ID.
   It should say "Valid credentials".
4. [ ] **Product catalog → Products → + New**: add `lumesa_plus_month`, `lumesa_plus_year` and `lumesa_pack_3`
   (or use **Import** once the App Store Connect API key is set up).
5. [ ] **Product catalog → Entitlements → + New**: identifier `plus`. Attach `lumesa_plus_month` and
   `lumesa_plus_year`. Do **not** attach the pack.
6. [ ] **Product catalog → Offerings → + New**: identifier `default`, then add three packages:
   - **Monthly** (`$rc_monthly`) → `lumesa_plus_month`
   - **Annual** (`$rc_annual`) → `lumesa_plus_year`
   - **Custom**, identifier `pack` → `lumesa_pack_3`

   Make sure `default` is marked **Current**.
7. [ ] **API keys:** copy the public App Store key (starts with `appl_`). It is meant to be in the app.
8. [ ] **Integrations → Webhooks → + New** (fill in, but only after C3 is deployed):
   - URL: `https://ocuimhtucbdcjflvlpzm.supabase.co/functions/v1/revenuecat`
   - Authorization header value: a long random string you make up (for example from a password manager).
     Keep it; it goes into Supabase in C2.
   - Environment: both production and sandbox.
   - Press **Send test event**. In Supabase, `purchase_events` should now have one row of type `TEST`.

## C. Supabase (about 10 minutes)

1. [ ] **SQL editor:** paste and run `server/supabase/migrations/0015_payments.sql`. It adds the
   `subscriptions` and `purchase_events` tables and makes `morning_numbers()` count real payers
   (production only, after the free trial). It doesn't change anything the app reads today.
2. [ ] Set the webhook secret (the string from B8):
   ```
   supabase secrets set REVENUECAT_WEBHOOK_AUTH="the string from B8"
   ```
3. [ ] Deploy the webhook: `supabase functions deploy revenuecat` (its login check is off in
   `config.toml`; it checks the secret itself).
4. [ ] Now do B8 and send the test event.

## D. Build and test with the switch on `beta` (about 30 minutes)

1. [ ] expo.dev → Lumesa → Environment variables → production: add `EXPO_PUBLIC_REVENUECAT_IOS_KEY` = the
   `appl_` key from B7.
2. [ ] Build and send to TestFlight: `eas build --platform ios --profile production`, then `eas submit --platform ios`.
3. [ ] Supabase SQL editor, testers only:
   ```sql
   insert into features (key, state) values ('paywall', 'beta') on conflict (key) do update set state = 'beta';
   ```
4. [ ] On your phone (with the beta code in Settings → Beta), sign in, open You → Settings → Manage, and buy
   the monthly plan with the sandbox tester. Then check:
   - [ ] The App Store sheet shows €5.99 and "1 week free".
   - [ ] After buying, Settings says you have Lumesa+.
   - [ ] Supabase `subscriptions` has a row with your user id, `active` true, `environment` SANDBOX.
   - [ ] Buy the 3-pick pack: `purchase_events` gets a `NON_RENEWING_PURCHASE` line.
   - [ ] Delete the app, install again, sign in, press **Restore purchases**: Lumesa+ comes back.
   - [ ] Sandbox subscriptions renew every few minutes and stop after a few renewals: within an hour the row
     should turn `active` false and the app should drop back to free picks the next time it opens.
   - [ ] `select * from morning_numbers(3)` still shows 0 payers (sandbox doesn't count).

## E. Apple review, then on

1. [ ] Attach the three products to the next version in App Store Connect (the version page has an
   "In-App Purchases and Subscriptions" section) and submit them together.
2. [ ] Update the App Store texts in `docs/app-store.md`: the review note "The app has no purchases in this
   version" must go, the App Privacy answers need **Purchases → Purchase history** (linked to the user, for
   app functionality), and the privacy policy should name RevenueCat as a processor.
3. [ ] Once Apple approves: switch on for everyone.
   ```sql
   insert into features (key, state) values ('paywall', 'on') on conflict (key) do update set state = 'on';
   ```
   To stop selling at any time, set it back to `off`: everyone picks freely again and people who paid keep Lumesa+.

### Things Apple may question (decide before submitting)

- **"Log in to subscribe":** guests must sign in before buying. Apple sometimes rejects apps that require an
  account to buy (guideline 5.1.1). If that happens, RevenueCat can sell to guests and move the purchase to the
  account when they sign in; it is a small change in `src/app/paywall.tsx`.
- **The student price pill** only says "opens soon". Reviewers dislike buttons that lead nowhere (guideline 2.1);
  hiding it until a student product exists is the safe choice.

---

## What the code does (for reference)

- `src/services/purchases.ts`: the only file that talks to RevenueCat. With the switch off, the app never
  starts RevenueCat (unless someone already has Lumesa+), so nothing changes for today's users.
- While Lumesa+ is for sale, the app checks at start-up whether it is still active and also listens while open,
  so a renewal or expiry shows straight away.
- `server/supabase/functions/revenuecat`: receives RevenueCat's webhook, ignores duplicates and late retries,
  keeps sandbox apart from real money. Tested with `deno test server/supabase/functions/revenuecat/lib_test.ts`.
- `server/supabase/migrations/0015_payments.sql`: the tables and the new `morning_numbers()`. Tried on a local
  Postgres 16 with a made-up trial, renewal, retry, late event, sandbox purchase and pack; not run on the live
  project.
- Deleting an account removes its subscription row; the purchase log keeps the line without the account link.
  The subscription itself is with Apple, so people still cancel it in their App Store settings.
