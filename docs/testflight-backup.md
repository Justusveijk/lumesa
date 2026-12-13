# If Apple is slow: the first 50 people through TestFlight

Use this if Lumesa 1.0 is still waiting for review on 19 December. Nothing here changes the version that is in review.

## Turn on a public TestFlight link (about 10 minutes, then Apple's beta check)

1. App Store Connect → Lumesa → **TestFlight**.
2. Left column, **External Testing** → the **+** → name the group `First 50`.
3. In the group: **Builds** → **+** → pick the newest build (the night build, or 1.0 if you'd rather).
4. Fill in **Test Information** if asked: what to test ("Scan a real menu at a real table and tell us if the pick was right"), your email, and the review notes from `docs/app-store.md`.
5. Submit for **Beta App Review**. The first external build is checked by Apple, usually within a day; later builds in the same version often go through at once.
6. Once approved: in the group, **Public Link** → **Enable Public Link** → **Limit number of testers: 50**. Copy the link.

People need the free TestFlight app first; the link walks them through it.

## The message to send

> Hey! I built an app that reads a restaurant menu and tells you what to order, with a drink to match. It's not in the App Store yet, but you can try it now: [link]
> You first install TestFlight (Apple's app for trying apps early), then Lumesa. Next time you're out to eat, point it at the menu and tell me if it got it right. Takes ten seconds.

Shorter, for a story or a group chat:

> Can't decide what to order? Lumesa reads the menu for you. Early access for the first 50: [link]

## Good to know

- Testers get every new build automatically, so fixes reach them without a new link.
- A TestFlight build stops working after 90 days. By then the App Store version will be out.
- Beta features stay behind the beta code; the public link doesn't change that.
