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

## Real run (about 15 minutes for two rounds, about $0.20 with Claude Haiku 5.5)

Needs [Deno](https://deno.com) and an Anthropic API key. A test key in its own workspace with a
$1 limit is the safest.

```bash
ANTHROPIC_API_KEY=sk-ant-... ANTHROPIC_MODEL=claude-haiku-5-5 \
  deno run -A scripts/bench-read/bench.ts scripts/bench-read/menus --runs 2 --out bench.json
```

It stops itself before spending more than `--budget` dollars (default 0.80). Use the same model id
as the live `ANTHROPIC_MODEL` secret, and `--price IN,OUT` if that model isn't Haiku 5.5.

## Without a key

`--simulate` answers every question with the right number of made-up dishes after the time a
model would take to write them (`--ttft`, `--speed`). It checks that splitting and merging work
and gives a first guess at the gain; it is not a measurement.
