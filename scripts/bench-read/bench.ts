// Times menu reading the old way (one question for the whole menu) against fast reading
// (every page at the same time), using the same code read-menu runs live (_shared/reader.ts).
//
// Scratch only: talks to the Anthropic API and nothing else. No Supabase, no database, no switch.
//
//   python3 scripts/bench-read/make-menus.py /tmp/bench-menus            # the five test menus
//   ANTHROPIC_API_KEY=... ANTHROPIC_MODEL=claude-haiku-5-5 \
//     deno run -A scripts/bench-read/bench.ts /tmp/bench-menus --runs 2   # real timings
//   deno run -A scripts/bench-read/bench.ts /tmp/bench-menus --simulate   # no key: a timing model
//
// Options:
//   --runs N        reads per menu per way (default 1). Ways alternate so neither gets a warm start.
//   --budget USD    stop before spending more than this (default 0.80, about €0.75).
//   --price IN,OUT  dollars per million input/output tokens (default 0.10,0.50, Claude Haiku 5.5).
//   --simulate      no API calls: each question takes ttft + output tokens / speed.
//   --speed T       simulated output tokens per second (default 150).
//   --ttft MS       simulated wait before the first token, per question (default 1200).
//   --thinking off  read without thinking first (READER_THINKING=off on the server).
//   --effort E      low, medium or high (READER_EFFORT on the server).
//   --only fast     time only fast reading (or "one go").
//   --menu NAME     time only the menus whose name contains NAME.
//   --out FILE      also write every result as JSON.
//   --dishes DIR    also write the dishes of every read to DIR (to compare what each way writes).

import { type Answer, cleanDishes } from "../../server/supabase/functions/_shared/menu.ts";
import { type Ask, askReader, readMenu, type ReaderOptions, type Usage } from "../../server/supabase/functions/_shared/reader.ts";

const args = Deno.args;
const flag = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : fallback;
};
const dir = args.find((a) => !a.startsWith("--") && !args[args.indexOf(a) - 1]?.startsWith("--")) ?? "bench-menus";
const simulate = args.includes("--simulate");
const runs = Number(flag("runs", "1"));
const budget = Number(flag("budget", "0.80"));
const [priceIn, priceOut] = flag("price", "0.10,0.50").split(",").map(Number);
const speed = Number(flag("speed", "150"));
const ttft = Number(flag("ttft", "1200"));
const outFile = flag("out", "");
const options: ReaderOptions = { thinking: flag("thinking", "") === "off" ? "off" : undefined, effort: (flag("effort", "") || undefined) as ReaderOptions["effort"] };
const only = flag("only", "");
const menuFilter = flag("menu", "");
const dishesDir = flag("dishes", "");
if (dishesDir) await Deno.mkdir(dishesDir, { recursive: true });
const label = `${options.thinking === "off" ? "nothink" : "think"}${options.effort ? `-${options.effort}` : ""}`;

type Page = { food: number; drinks: number };
const truth: Record<string, Page[]> = JSON.parse(await Deno.readTextFile(`${dir}/truth.json`));

const b64 = (bytes: Uint8Array) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

/** A menu as read-menu receives it: one PDF, or photos in page order. */
async function load(name: string): Promise<{ pdf: string | null; images: string[] }> {
  if (name.endsWith(".pdf")) return { pdf: b64(await Deno.readFile(`${dir}/${name}`)), images: [] };
  const files = [...Deno.readDirSync(`${dir}/${name}`)].map((f) => f.name).filter((f) => f.endsWith(".jpg"))
    .sort((a, b) => Number(a.match(/\d+/)?.[0]) - Number(b.match(/\d+/)?.[0]));
  return { pdf: null, images: await Promise.all(files.map(async (f) => b64(await Deno.readFile(`${dir}/${name}/${f}`)))) };
}

// ---- the simulated reader -----------------------------------------------------------------------
// Answers with the right number of made-up dishes, after as long as a model would take to write
// them. Output is what makes reading slow, so this is a fair first guess, not a measurement.
const FOOD_TOKENS = 95; // a dish with features, contains, mayContain and an "about" line
const DRINK_TOKENS = 60; // a drink with kind, style and sometimes a note
const PAGE_INPUT_TOKENS = 1600; // a PDF page or a 1,568 px photo, roughly
const PROMPT_TOKENS = 1300;

function simulatedAsk(pages: Page[], log: (u: Usage) => void): Ask {
  return async (_content, _max, prompt) => {
    const m = prompt.match(/pages? (\d+)(?: to (\d+))? of a (\d+)-page/);
    const from = m ? Number(m[1]) : 1;
    const to = m ? Number(m[2] ?? m[1]) : pages.length;
    const mine = pages.slice(from - 1, to);
    const food = mine.reduce((n, p) => n + p.food, 0);
    const drinks = mine.reduce((n, p) => n + p.drinks, 0);
    const output = 40 + food * FOOD_TOKENS + drinks * DRINK_TOKENS;
    const ms = ttft + (output / speed) * 1000;
    await new Promise((r) => setTimeout(r, ms));
    log({ input_tokens: PROMPT_TOKENS + mine.length * PAGE_INPUT_TOKENS, output_tokens: output, ms, stop: "end_turn" });
    const dishes = [
      ...Array.from({ length: food }, (_, i) => ({ name: `Dish ${from}-${i}`, section: "main" })),
      ...Array.from({ length: drinks }, (_, i) => ({ name: `Drink ${from}-${i}`, section: "drink", drinkKind: "beer" })),
    ];
    return { isMenu: dishes.length > 0, place: "", dishes } as Answer;
  };
}

// ---- the run -----------------------------------------------------------------------------------
const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
const model = Deno.env.get("ANTHROPIC_MODEL");
if (!simulate && (!apiKey || !model)) {
  console.error("Set ANTHROPIC_API_KEY and ANTHROPIC_MODEL, or pass --simulate.");
  Deno.exit(1);
}

type Result = { menu: string; way: "one go" | "fast"; run: number; seconds: number; found: number; expected: number; questions: number; slowestQuestion: number; inTokens: number; outTokens: number; cost: number; cutOff: number; failed: boolean };
const results: Result[] = [];
let spent = 0;

for (const menu of Object.keys(truth).filter((m) => m.includes(menuFilter))) {
  const pages = truth[menu];
  const expected = pages.reduce((n, p) => n + p.food + p.drinks, 0);
  const { pdf, images } = await load(menu);
  for (let run = 1; run <= runs; run++) {
    // Alternate which way goes first, so a warm connection or cache doesn't favour one.
    const ways = (run % 2 ? ["one go", "fast"] : ["fast", "one go"]).filter((w) => !only || w === only) as ("one go" | "fast")[];
    for (const way of ways) {
      if (!simulate && spent >= budget) {
        console.error(`Stopped: spent $${spent.toFixed(3)}, budget $${budget}.`);
        break;
      }
      const usage: Usage[] = [];
      const ask = simulate ? simulatedAsk(pages, (u) => usage.push(u)) : askReader(apiKey!, model!, Deno.env.get("ANTHROPIC_WORKSPACE_ID"), (u) => usage.push(u), options);
      const started = performance.now();
      const answer = await readMenu(ask, pdf, images, way === "fast");
      const seconds = (performance.now() - started) / 1000;
      const inTokens = usage.reduce((n, u) => n + (u.input_tokens ?? 0), 0);
      const outTokens = usage.reduce((n, u) => n + (u.output_tokens ?? 0), 0);
      const cost = (inTokens * priceIn + outTokens * priceOut) / 1e6;
      if (!simulate) spent += cost;
      const cleaned = answer?.dishes ? cleanDishes(answer.dishes) : [];
      const found = cleaned.length;
      if (dishesDir) await Deno.writeTextFile(`${dishesDir}/${menu.replace(/\.pdf$/, "")}.${way === "fast" ? "fast" : "onego"}.${label}.run${run}.json`, JSON.stringify({ place: answer?.place, sharing: answer?.sharing, dishes: cleaned }, null, 1));
      const r: Result = {
        menu, way, run, seconds, found, expected, questions: usage.length, slowestQuestion: Math.max(0, ...usage.map((u) => u.ms)) / 1000,
        inTokens, outTokens, cost, cutOff: usage.filter((u) => u.stop === "max_tokens").length, failed: !answer,
      };
      results.push(r);
      console.log(`${menu.padEnd(26)} ${way.padEnd(6)} run ${run}: ${seconds.toFixed(1).padStart(5)} s, ${String(found).padStart(3)}/${expected} found, ${r.questions} question(s), $${cost.toFixed(4)}${r.cutOff ? `, ${r.cutOff} cut off` : ""}${r.failed ? ", FAILED" : ""}`);
    }
  }
}

// ---- the summary -------------------------------------------------------------------------------
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN;
};
console.log(`\n${simulate ? `SIMULATED (${speed} tokens/s, ${ttft} ms to first token)` : `MEASURED with ${model}, thinking ${options.thinking ?? "default"}, effort ${options.effort ?? "default"}`}\n`);
console.log("| Menu | Pages | One go | Fast | Faster by | Found (one go → fast) |");
console.log("|---|---|---|---|---|---|");
for (const menu of Object.keys(truth)) {
  const one = results.filter((r) => r.menu === menu && r.way === "one go");
  const fast = results.filter((r) => r.menu === menu && r.way === "fast");
  if (!one.length && !fast.length) continue;
  if (!one.length || !fast.length) {
    const rs = one.length ? one : fast;
    console.log(`| ${menu} | ${truth[menu].length} | ${one.length ? median(one.map((r) => r.seconds)).toFixed(1) + " s" : "-"} | ${fast.length ? median(fast.map((r) => r.seconds)).toFixed(1) + " s" : "-"} | - | ${median(rs.map((r) => r.found))} of ${rs[0].expected} |`);
    continue;
  }
  const a = median(one.map((r) => r.seconds)), b = median(fast.map((r) => r.seconds));
  console.log(`| ${menu} | ${truth[menu].length} | ${a.toFixed(1)} s | ${b.toFixed(1)} s | ${(a / b).toFixed(1)}× | ${median(one.map((r) => r.found))} → ${median(fast.map((r) => r.found))} of ${one[0].expected} |`);
}
const total = results.reduce((n, r) => n + r.cost, 0);
console.log(`\n${simulate ? "Would cost" : "Spent"} about $${total.toFixed(3)} for ${results.length} reads.`);
if (outFile) await Deno.writeTextFile(outFile, JSON.stringify(results, null, 1));
