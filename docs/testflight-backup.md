# If Apple is slow: the first 50 people through TestFlight

Use this if Lumesa 1.0 is still waiting for review on 19 December. Nothing here changes the version that is in review.

Checked against Apple's App Store Connect Help on 14 December 2026 ("Invite external testers", "Provide test information", "TestFlight overview"). Button names below are Apple's.

## Before you start (once)

- **An internal group must exist** before App Store Connect lets you make an external one. If TestFlight → **Internal Testing** is empty, click **+** next to it, make a group (for example `Numina`), add yourself.
- **Export compliance** is already answered in the build (`ITSAppUsesNonExemptEncryption: false` in `app.json`), so the build won't sit on "Missing Compliance".
- **Pick the build.** The 1.0 build that is in App Review can also go to TestFlight. A night build (currently 1.0.1) is a new version, so it gets its own first Beta App Review. Either way, unfinished features stay behind the beta code and server switches.

## Turn on a public TestFlight link (about 10 minutes, then Apple's beta check)

1. App Store Connect → **Apps** → Lumesa → **TestFlight** tab.
2. **Test Information** (sidebar, under **Additional**), English:
   - **Beta App Description** (required): "Lumesa reads a restaurant menu and picks three dishes for you, with a drink to match. Scan a real menu at a real table and tell us if the pick was right."
   - **Feedback Email**: justus@numinalabs.app (also the reply-to on email invites).
   - Leave **App Information** under **Invitation Experience** ticked once 1.0 is approved; until then there are no approved screenshots for it to show.
   - **Beta App Review Information**: contact details and the review notes from `docs/app-store.md` section 6 (sign-in not required; include Apple's beta code so the reviewer can see Friends, Map and To try).
3. Sidebar: the **+** next to **External Testing** → name the group `First 50` → **Create**.
4. In the group: **Add Builds** → iOS and the version → select the build → **Add**.
5. In the **What to Test** box: "Scan a real menu at a real table and tell us if the pick was right. To send feedback, take a screenshot and tap Share Beta Feedback." Tick **Automatically notify testers**.
6. Click **Submit Review**. Apple checks the first build of each version, usually within a day; later builds of the same version may not need a full review. Admins get an email when it's approved. A rejection shows under **General** → **App Review**.
7. In the group's testers section: **Create Public Link** → **Open to Anyone** → **Confirm**. Under **Tester Limit**, **Set Limit** → `50`. Copy the link (`https://testflight.apple.com/join/…`).
   - Change it later with **Manage** next to Public Link → **Save**. Raising the limit or turning the link off works the same way.
   - Send the link only once the build shows approved, so nobody lands on an empty page.

People need the free TestFlight app first; the link walks them through it.

## The message to send

English:

> Hey! I built an app that reads a restaurant menu and tells you what to order, with a drink to match. It's not in the App Store yet, but you can try it now: [link]
> You first install TestFlight (Apple's app for trying apps early), then Lumesa. Next time you're out to eat, point it at the menu and tell me if it got it right. Takes ten seconds.

Dutch:

> Hé! Ik heb een app gemaakt die een menukaart leest en zegt wat je moet bestellen, met een drankje erbij. Hij staat nog niet in de App Store, maar je kunt hem nu al proberen: [link]
> Installeer eerst TestFlight (de app van Apple om apps vroeg te testen), daarna Lumesa. Ga je de volgende keer uit eten, richt hem op de kaart en laat me weten of hij het goed had. Duurt tien seconden.

Shorter, for a story or a group chat:

> Can't decide what to order? Lumesa reads the menu for you. Early access for the first 50: [link]

> Geen idee wat je moet bestellen? Lumesa leest de kaart voor je. Vroege toegang voor de eerste 50: [link]

## Good to know

- Testers get every new build automatically, so fixes reach them without a new link.
- A TestFlight build stops working after 90 days. By then the App Store version will be out.
- Beta features stay behind the beta code; the public link doesn't change that.
- Apple allows up to 10,000 external testers per app and up to six builds sent for review per 24 hours.
- The group page warns you when the public link is full or a build is close to expiring.
