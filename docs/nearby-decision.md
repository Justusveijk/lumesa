# Online menu lookup (nearby): yes or no?

Brief for Justus, 14 December 2026. Nothing was switched on or deployed for this; the `nearby` switch is still `off`.

## Recommendation

**Not for everyone yet. Yes for testers after one more test.**

Two tests found a usable menu for 4 of 10 restaurants (2 of 5 each time). That is too low to promise
"menus ready near you" to the first 100 users. The fixes from the second test have not been tried yet,
and they target the cause of 2 of the 3 misses. If a third test finds 3 or more of 5 in the right
neighbourhood, put it on `beta` for testers. If not, leave it off for the 5 January launch; scanning
works without it.

## What the two December tests found

| | Test 1 (13 Dec) | Test 2 (14 Dec) |
|---|---|---|
| Setup | Areas of 11 x 7 km, web search only | Areas of 2.2 x 1.4 km, search + opening the menu page |
| Menus found | 2 of 5 | 2 of 5 |
| In the right place | 1 of 2 ("Utrecht centrum" gave Vroeg in Bunnik) | 2 of 2 (both Czaar Peterstraat, Oost) |
| Drinks found | none | 14 drinks at De Koffie Broeder |
| Problems | Van Dam Brasserie: lunch menu only, from OpenTable | Loetje and Seoul Sista ran out of room while thinking (no answer); Miso Sushi not found; De Koffie Broeder's menu came from neotaste.com, not its own site; one dish listed twice |
| Time | (not logged) | 35 to 75 seconds per area, in the background |

Fixed after test 2 (commit 053ef0b, on night-build, not deployed): twice the output room (32,000 tokens)
and repeated dishes kept once. Not yet fixed: a third-party site such as neotaste.com is still accepted
when the model judges it to be the same restaurant.

Sources: function logs of 14 Dec (13:54 to 13:56 UTC), the `menus` rows with `source = 'web'`, and
`docs/SETUP.md`.

## What it costs

Measured from the token counts of the five lookups in test 2 (per lookup: 38k to 128k tokens read,
8k to 17k written, 1 to 3 web searches at $10 per 1,000; opening pages costs only the tokens).
The model is whatever `ANTHROPIC_MODEL` is set to on the server; SETUP.md sets Claude Haiku 5.5.

| | Per lookup | Per area (5 lookups, the default) | Per menu found (at 2 in 5) | Worst day (10 areas) |
|---|---|---|---|---|
| Claude Haiku 5.5 | $0.02 to $0.12, about $0.04 | about $0.20 to $0.50 | $0.10 to $0.25 | about $2 to $5 |
| Claude Sonnet 5.5 (for comparison) | about $0.34 | about $1.70 | about $0.85 | about $17 |

The Haiku range is wide because its price goes up fivefold for prompts over 100k tokens, and the logs
only show the total per lookup. Euros are a little lower than dollars. Misses cost the same as hits.

For the launch areas (Oost, Centrum, De Pijp, Utrecht centrum: roughly 10 to 15 areas of this size),
filling them once costs about €2 to €7 on Haiku. After that an area is only looked at again after 30 days.

## If you say yes

1. A third test of 5 lookups (about €0.25 on Haiku): `supabase functions deploy nearby`, then set the switch to
   `beta` for the test only (the function does nothing while it is `off`), open the app in a new area, and set it
   back to `off` straight after. Needs your go-ahead, since it is a deploy and a switch on the live project.
2. If 3 or more of 5 are found in the right place: `update features set state = 'beta' where key = 'nearby';` and leave it there.
3. Keep `WARM_AREAS_PER_DAY` at 10 and a monthly spend limit on the Anthropic workspace.
