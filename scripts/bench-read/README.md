# Menu reading bench

Times how long `read-menu` takes on a long menu the old way (one question for the whole menu)
and with fast reading (the `fastRead` switch: every page at the same time, then merged).

It runs the same reading code as the live function (`server/supabase/functions/_shared/reader.ts`),
but talks to nothing except the Anthropic API: no Supabase, no database, no switch. Nothing it does
changes the app or what users see.

## The test menus

`menus/` holds five long, made-up menus (no real restaurants):

| Menu | Kind | Pages | Dishes and drinks |
|---|---|---|---|
| 1-brasserie-oostkant.pdf | PDF, Dutch brasserie | 8 | 160 |
| 2-trattoria-sette.pdf | PDF, Italian, with a cover page | 12 | 164 |
| 3-izakaya-kumo.pdf | PDF, two columns, sharing plates | 6 | 114 |
| 4-grandcafe-lindeboom/ | 9 phone-style photos | 9 | 202 |
| 5-burgerbar-utrecht/ | 9 phone-style photos | 9 | 174 |

`menus/truth.json` says how much is on each page, so the bench can tell how much the reader found.
`make-menus.py` makes them again (needs `reportlab`, `Pillow` and `pdftoppm`).

## Real run (about 15 minutes for two rounds, about $0.35 with Claude Haiku 5.5)

Needs [Deno](https://deno.com) and an Anthropic API key. A test key in its own workspace with a
$1 limit is the safest.

```bash
ANTHROPIC_API_KEY=sk-ant-... ANTHROPIC_MODEL=claude-haiku-5-5 \
  deno run -A --node-modules-dir=auto scripts/bench-read/bench.ts scripts/bench-read/menus --runs 2 --out bench.json
```

It stops itself before spending more than `--budget` dollars (default 0.80). Use the same model id
as the live `ANTHROPIC_MODEL` secret, and `--price IN,OUT` if that model isn't Haiku 5.5.

## Without a key

`--simulate` answers every question with the right number of made-up dishes after the time a
model would take to write them (`--ttft`, `--speed`). It checks that splitting and merging work
and gives a first guess at the gain; it is not a measurement.

## Results, 14 Dec 2026 (claude-haiku-5-5, 2 rounds, $0.35)

| Menu | Pages | One go | Fast | Faster by | Found (one go → fast) |
|---|---|---|---|---|---|
| 1-brasserie-oostkant.pdf | 8 | 74.5 s | 24.2 s | 3.1× | 113.5 → 160 of 160 |
| 2-trattoria-sette.pdf | 12 | 76.8 s | 35.8 s | 2.1× | 134 → 156.5 of 164 |
| 3-izakaya-kumo.pdf | 6 | 67.2 s | 24.4 s | 2.8× | 114 → 114 of 114 |
| 4-grandcafe-lindeboom | 9 | 80.3 s | 25.7 s | 3.1× | 119 → 202 of 202 |
| 5-burgerbar-utrecht | 9 | 76.0 s | 16.8 s | 4.5× | 150 → 174 of 174 |

Medians of two reads each. 5 of the 10 one-go reads ran out of room (24,000 output tokens) and
lost dishes, down to 67 of 202. No fast read was cut off. Fast reading cost about 1.5× as much
($0.017–0.025 against $0.011–0.014 per menu).

## Faster still, 14 Dec 2026 (claude-haiku-5-5)

Fast reading with `--thinking off` (READER_THINKING=off on the server) and one page per question
(MAX_PARTS 16), 3 rounds, $0.20 for 15 reads:

| Menu | Pages | Before (one go) | Fast | Fast, no thinking | Found |
|---|---|---|---|---|---|
| 1-brasserie-oostkant.pdf | 8 | 74.5 s | 24.2 s | 10.5 s | 160 of 160 |
| 2-trattoria-sette.pdf | 12 | 76.8 s | 35.8 s | 7.9 s | 164 of 164 |
| 3-izakaya-kumo.pdf | 6 | 67.2 s | 24.4 s | 11.1 s | 114 of 114 |
| 4-grandcafe-lindeboom | 9 | 80.3 s | 25.7 s | 11.7 s | 202 of 202 |
| 5-burgerbar-utrecht | 9 | 76.0 s | 16.8 s | 10.1 s | 174 of 174 |

Every dish found on every read, nothing cut off, about $0.010–0.015 per menu (the same as one go
with thinking). Low effort (`--effort low`) was slower than no thinking and missed dishes once.
With two pages per question, no thinking missed up to 60 of 164 dishes: keep one page per question.
The bench counts dishes; it does not judge how good the features and "about" lines are.
