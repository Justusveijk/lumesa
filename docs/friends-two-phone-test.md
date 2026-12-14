# Friends tables: two-phone test (15 minutes)

One run through everything a table does, with two phones next to each other.
Phone **A** is yours, phone **B** is a second phone with a **different account** (a friend's iPhone, or a spare one logged in with email).

Tick each line as you go. If something fails, write what you saw in the last column and carry on: most steps don't depend on the one before.

## Before you start (2 min)

| # | Do | Expect | ✓ / what happened |
|---|----|--------|------|
| 0.1 | Both phones: install the newest TestFlight build (not Expo Go: Expo Go has no notifications and no calendar). | App opens. | |
| 0.2 | Both: You → Settings → Beta → enter `lamp` → Join. | "Beta features are on for this phone." A **Friends** tab with a Beta badge. | |
| 0.3 | Both: log in. A with Apple, B with Apple or "Use email" (a different account than A). | Friends tab no longer says "Log in to set a table". | |
| 0.4 | A: add your name if the Friends tab asks ("Add my name"). **Leave B without a name** for now. | | |

Checked on the live server on 14 Dec 2026 (read only): the tables functions from migrations 0005 and 0006 are there, `friends` is on `beta`, the `lamp` code exists, and the `notify` function is deployed. So nothing needs switching on for this test.

## 1. Set a table and sit down together (3 min)

| # | Phone | Do | Expect | ✓ / what happened |
|---|-------|----|--------|------|
| 1.1 | A | Friends → tap a dark spot → name it `Test table` → **Light it**. | The phone asks to allow notifications: **Allow**. A table appears on the floor: "Just you. Tap to invite". | |
| 1.2 | A | Open the table. | "1 of 4 chairs taken", a **Code XXXXXX** pill. Write the code down: ______ | |
| 1.3 | A | Tap the code pill (or the open chair) → share sheet → send the message to B (iMessage/WhatsApp). | Message says *Come sit at my table "Test table"…* with a link and the six-letter code. | |
| 1.4 | B | Tap the link in the message. | **Note what happens.** The link is `https://numinalabs.app/lumesa/join?code=…`; the app has no universal link set up, so this probably opens the website, not the app. Write down whether it lands you at the table. | |
| 1.5 | B | Friends → **Join with a code** → type `ZZZZZZ` → **Sit down**. | "No table with that code. Check it with whoever sent it." | |
| 1.6 | B | Join with the real code. | Allow notifications. B lands straight on "Test table", "2 at the table", "2 of 4 chairs taken". | |
| 1.7 | A | Wait a few seconds. | Notification: **"Someone sat down at Test table."** ("Someone", because B has no name yet.) | |
| 1.8 | A | Tap the notification. | Opens Test table. **Check:** does it show B? If it still says "Just you", go back to Friends and open the table again, and note that here. | |
| 1.9 | A | Look at B's chair. | B shows as "?". | |

## 2. Where: vote on a place (3 min)

| # | Phone | Do | Expect | ✓ / what happened |
|---|-------|----|--------|------|
| 2.1 | A | Where tab → type `Bar Botanique` → **Put it up**. | Appears with 1 vote, "Voted". Header: "Looks like Bar Botanique." | |
| 2.2 | B | — | Notification: **"[A's name] put Bar Botanique up for a vote at Test table."** | |
| 2.3 | B | Back to Friends, then open the table again. | Bar Botanique, 1 vote, button says "Vote". | |
| 2.4 | B | Put up `Café de Klos`. | Two places, 1 vote each. Header: "A tie. Someone break it." | |
| 2.5 | B | Put up `bar botanique` (lower case). | No second Bar Botanique. B's vote is added to it: 2 votes. Header: "Looks like Bar Botanique." | |
| 2.6 | A | Back to Friends. | Under the table on the floor: "Bar Botanique leads". | |
| 2.7 | A | If you have places on your To try list: open the table → tap one under "From your To try list". | It goes up with your vote. Skip if the list is empty. | |

## 3. When: vote on a day, get a plan (3 min)

| # | Phone | Do | Expect | ✓ / what happened |
|---|-------|----|--------|------|
| 3.1 | A | "The plan" box. | "Once a place and a day lead the vote…" (no day yet). | |
| 3.2 | A | When tab → **+ Suggest a day** → Evening → pick the coming Friday. | Day appears with "1 can make it", "I can". | |
| 3.3 | B | — | Notification: **"… suggested Fri [date], evening at Test table. Can you make it?"** | |
| 3.4 | B | Reopen the table → When → tap **Can do** on Friday. Then suggest Saturday **lunch**. | Friday: 2 can make it. Saturday lunch: 1. | |
| 3.5 | B | "The plan" box. | **"Fri [date], evening at Bar Botanique"** and an **Add to calendar** button. | |
| 3.6 | B | **Add to calendar**. | The phone's new-event screen, filled in: "Test table at Bar Botanique", Fri 19:00–21:30, location Bar Botanique, notes listing who's at the table. Tap **Cancel** (or Add and delete it later). | |
| 3.7 | B | Tap **I can** on Friday to take the vote back. | Friday and Saturday tie at 1; the plan goes back to "Once a place and a day lead…". | |

## 4. Chairs, name and rename (2 min)

| # | Phone | Do | Expect | ✓ / what happened |
|---|-------|----|--------|------|
| 4.1 | A | Tap **−** until it stops. | Stops at 2 chairs (never fewer than the people sitting). | |
| 4.2 | A | Tap **+** a few times. | Goes up; stops at 12. | |
| 4.3 | A | **Rename** → `Test table 2` → Save. | New name on the table and on the floor. | |
| 4.4 | B | Add a name (Friends → "Add my name"). Reopen the table on A. | A now sees B's name (or initial) instead of "?". | |
| 4.5 | B | Reopen the table. | B sees the new name `Test table 2` and the new chair count. | |

## 5. Leave and clean up (2 min)

| # | Phone | Do | Expect | ✓ / what happened |
|---|-------|----|--------|------|
| 5.1 | B | **Leave this table** → "Sure? Tap again to leave." → tap again. | Back on Friends; the table is gone from B's floor. | |
| 5.2 | A | Back to Friends, reopen the table. | "Just you". Places and days are still there. | |
| 5.3 | A | Leave the table. | Floor is empty. The table is deleted on the server (the last one out clears it). | |
| 5.4 | B | Join with the old code again. | "No table with that code." | |

## Not covered here

- The **What** tab (picking dishes for the whole table) isn't built yet and isn't shown.
- The six-table limit ("Six tables is the limit…") and a full table of 12 need more time or phones.
- The other phone doesn't update by itself: a change on one phone shows on the other when you go back to Friends and open the table again. Steps 1.8 and 2.3 check how that feels.
- Notification rate limit: 30 per person per hour. Plenty for this run; don't run the script more than twice in an hour.

## After the run

Send the filled-in table (a photo of it is fine) to the project thread. Anything in the last column becomes a fix.
