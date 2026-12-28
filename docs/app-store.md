# Lumesa on the App Store: what to paste where

Everything below goes into App Store Connect (appstoreconnect.apple.com → Lumesa).
Written 7 December 2026 for the first release, with Lumesa+ switched off (free for everyone).

## 1. App information

| Field | Paste this |
| --- | --- |
| Name | Lumesa |
| Subtitle (30 max) | Stop reading. Start eating. |
| Primary category | Food & Drink |
| Secondary category | Lifestyle |
| Support URL | https://numinalabs.app/lumesa |
| Marketing URL | https://numinalabs.app/lumesa |
| Privacy Policy URL | https://numinalabs.app/lumesa/privacy |
| Copyright | 2026 Numina Labs |
| Price | Free |

## 2. Version page

**Promotional text (170 max)**

Skip the menu. Keep the conversation. Point Lumesa at it and get your pick in ten seconds, with a drink to match.

**Description**

Lumesa reads the menu so you don't have to.

Point your phone at any restaurant menu, or add a photo or a PDF. Ten seconds later you get your pick: N°1, with N°2 and N°3 behind it, and a drink that goes with it.

HOW IT WORKS
• Scan the menu with your camera, or use a photo or PDF.
• Answer one quick question about how hungry you are, or skip it.
• Get three picks, ranked for you, with a drink pairing.
• Don't know a dish? Tap "Tell me more" and Lumesa explains it in plain words.

IT LEARNS YOUR TASTE
• A short taste test at the start (you can skip it).
• Set your food rules once: vegetarian, no pork, no shellfish and more.
• Tell Lumesa afterwards whether it chose right. The next pick gets better.

GOOD TO KNOW
• Lumesa guesses at allergens from the menu text. Always check with your waiter.
• You can use Lumesa without an account. Log in to keep your taste when you change phones.
• No ads. Your name is never shared with restaurants.

Made in Amsterdam by Numina Labs.

**Keywords (100 max)**

menu,restaurant,food,dinner,scan,order,dish,recommendation,wine,pairing,eat,taste,picker,what to eat

**What's New** (not shown for the first version; for later updates)

For 1.0.2:

> Your taste, your way. Tell me what you love and what you'd rather have less of, and my picks follow. Tick ingredients that aren't for you and I'll steer around them.
>
> Starter, main, dessert? Say what you're having and I'll pick the whole combination.
>
> Only curious about a menu? Tap "Just looking".
>
> Also: zoom on the menu camera, and better on small screens and with larger text.

## 3. Screenshots

Eight connected screenshots are in `brand/app-store/` (`lumesa-1.png` to `lumesa-8.png`, 1290 × 2796, the 6.9-inch slot).
Upload them in that order: the phone in 1 continues into 2, and the one in 7 continues into 8.
They show only what is in the first release (no Friends, Map or To try), all with the sample restaurant Café Linde.
The camera view in 1-2 is drawn; the other screens come from the app itself.

## 4. Age rating answers

Answer "None" to everything except:

- **Alcohol, tobacco or drug use or references:** Infrequent/Mild (Lumesa suggests drinks such as wine or beer).

With the food rule "No alcohol", Lumesa only suggests drinks without it.

## 5. App Privacy answers ("nutrition label")

**Do you collect data?** Yes.
**Is any data used for tracking?** No. No ads, no ad networks.

| Data type | Collected | Linked to the person | Purpose |
| --- | --- | --- | --- |
| Email address | Yes (only if they log in) | Yes | App functionality |
| Name | Yes (first name, optional) | Yes | App functionality |
| Precise location | Yes (only if allowed) | No | App functionality |
| User content: other (taste, food rules, picks, feedback) | Yes | Yes | App functionality, Product personalisation |
| Product interaction (which dishes were picked) | Yes | Yes | Analytics, App functionality |
| Sensitive info (food rules such as halal or vegan can reveal religion or health; synced only for people who log in) | Yes | Yes | App functionality |
| User ID | Yes | Yes | App functionality |
| Device ID (push notification token) | Yes | Yes | App functionality |

Not collected: photos (menu photos are read and not kept), contacts, health, financial info, browsing history, search history, purchases (until Lumesa+ is on), diagnostics.

## 6. App Review information

- **Sign-in required:** No.
- **Contact:** Justus van Eijk, justus@numinalabs.app, +31 85 744 4846.
- **Attachment:** add a photo or PDF of any restaurant menu, so the reviewer has one to scan.

**Notes (paste this):**

Lumesa reads a restaurant menu and recommends three dishes with a drink.

No account is needed. To try it:
1. Open the app and tap "Skip the taste test" (or do the short taste test).
2. If a login question appears, tap "Not now". (Skipping the taste test goes straight to the app.)
3. On the Scan tab, point the camera at any menu, or tap "Use photos" / "Use a PDF" and choose the menu attached to this submission.
4. Tap "Read it", then "Skip, just pick". The three picks appear in about ten seconds.

Accounts are optional. Sign in with Apple is offered, as well as a one-time code by email. An account can be deleted in the app: You → Settings → Delete my account.

The app has no purchases in this version. Everything is free.

This version has five tabs: Scan, Map, To try, Friends and You. Friends needs a free account, because tables are shared with other people; Sign in with Apple works. Everything else works without one. Features still in testing are hidden from everyone except invited testers.

Menu photos are sent to our server to be read, and are not stored with the person's name. Allergen information is a guess from the menu text; the app says so and tells people to check with the waiter.

Camera is used to photograph menus. Location is used to tie a menu to the right restaurant and to show the map. Notifications are used for news from a shared table and one reminder the day after a meal.

## 7. Before you press "Submit for Review"

0. Don't put a beta code in the review notes. Since 19 Dec the tester code field is hidden too, and nothing in the app opens it. Phones that already joined keep their access. To bring the field back in a later version, set `CODE_ENTRY` in `src/services/features.ts` to `true`.
1. Give Apple its own beta code and stop using `lamp` (anyone can guess it). In Supabase → SQL editor:
   ```sql
   insert into beta_codes (code, active) values ('applereview26', true);
   update beta_codes set active = false where code = 'lamp';
   insert into beta_codes (code, active) values ('PICK-YOUR-OWN-CODE', true); -- for your testers
   ```
   Put `applereview26` in the notes above.
2. Export compliance: "Does your app use encryption?" → only standard HTTPS → No documentation needed.
3. Content rights: no third-party content → No.
4. Advertising identifier: No.
5. Test the build on your phone once: Apple sign-in, a scan, delete account, a notification from a table.

## 8. Login emails (Supabase → Authentication → Emails)

Both "Magic Link" and "Confirm signup" templates:

**Subject:** Your Lumesa code: {{ .Token }}

**Body:**

```html
<div style="font-family: -apple-system, Helvetica, Arial, sans-serif; max-width: 420px; margin: 0 auto; padding: 32px 24px; color: #1A0E0C;">
  <div style="width: 44px; height: 44px; border-radius: 22px; background: #9E2B3C; margin-bottom: 24px;"></div>
  <p style="font-size: 18px; margin: 0 0 8px;">Here's your code for Lumesa.</p>
  <p style="font-size: 36px; font-weight: 700; letter-spacing: 6px; margin: 16px 0;">{{ .Token }}</p>
  <p style="font-size: 14px; color: #6B5E5B; margin: 0;">Type it into the app. It works for one hour. If you didn't ask for it, ignore this email.</p>
  <p style="font-size: 12px; color: #6B5E5B; margin-top: 32px;">Lumesa, by Numina Labs</p>
</div>
```

Sender name: Supabase → Authentication → SMTP settings → Sender name: `Lumesa`.

## 9. Later: turning Lumesa+ on

1. Create the products in App Store Connect and connect RevenueCat (docs/SETUP.md).
2. Set the switch to `beta` (see "Lumesa+ switch" in docs/SETUP.md) and let testers buy in the sandbox.
3. Submit an update that includes the in-app purchases for review.
4. Once approved, set the switch to `on`.

## 10. Payments with Apple (when you want Lumesa+ on)

Apple pays straight into your bank account, once a month. Stripe is not involved and not needed.

1. App Store Connect → Business (Agreements, Tax and Banking): accept the **Paid Apps** agreement, add your bank account (IBAN) and fill in the tax forms. Apple can take a few days to approve this, so start early.
2. App Store Connect → Lumesa → Subscriptions: create a group "Lumesa+" with `lumesa_plus_month` (€5.99) and `lumesa_plus_year` (€39.99), both with a 7-day free trial. Under In-App Purchases: a consumable `lumesa_pack_3` (€3.99).
3. RevenueCat (free): new project → add the iOS app (`app.numinalabs.lumesa`) → connect it to App Store Connect → make an entitlement `plus` and an offering with the three products (the pack's identifier must be `pack`).
4. Put RevenueCat's public iOS key (starts with `appl_`) in the EAS production environment as `EXPO_PUBLIC_REVENUECAT_IOS_KEY`, then build.
5. Set the Lumesa+ switch to `beta`, test a purchase with a sandbox account, submit the build with the purchases attached, and set the switch to `on` once Apple approves.

Step by step, with the Supabase part: docs/payments-checklist.md.

## 11. Google sign-in (about 20 minutes)

1. console.cloud.google.com → new project "Lumesa" → APIs & Services → OAuth consent screen: External, app name Lumesa, your email.
2. Credentials → Create credentials → OAuth client ID, twice:
   - **iOS**, bundle id `app.numinalabs.lumesa`
   - **Web application** (no extra settings)
3. Supabase → Authentication → Sign In / Providers → Google: turn on, paste the **web** client ID and secret, and add the **iOS** client ID under "Authorized Client IDs".
4. EAS → production environment variables: `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` (the iOS id) and `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (the web id).
5. Build. The Google button appears by itself once the ids are there.

Details: docs/SETUP.md, "Sign in with Google".
