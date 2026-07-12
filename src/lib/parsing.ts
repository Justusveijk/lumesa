import { z } from 'zod';
import type Anthropic from '@anthropic-ai/sdk';
import { getAnthropic } from './anthropic';
import {
  EU_ALLERGENS,
  MOOD_FITS,
  PORTIONS,
  TEXTURES,
  DIET_FLAGS,
  DISH_CATEGORIES,
  type DishCategory,
  type FlavourTags,
  type DietFlags,
} from './constants';
import type { AiAllergens } from '@/types/db';

// Vision-capable parsing (spec §2, §9). Haiku 4.5 reads text, images and PDFs.
const MODEL = 'claude-haiku-4-5-20251001';

// The allergen output is kept compact (two short arrays, not 14 objects per
// dish) so large multi-page menus don't blow the output-token budget and get
// truncated into invalid JSON (Fix Pack 3 §6). The 14-allergen review grid is
// rebuilt from these arrays; anything absent defaults to not-present.
const SYSTEM = `You extract structured data from restaurant menus for an allergen-aware recommender. Return STRICT JSON ONLY: a single array, no prose, no markdown fences.

CRITICAL — only extract text ACTUALLY LEGIBLE in this image. Never invent, guess, or complete dish names from imagination. If the image is blurry, dark, angled beyond reading, or is not a menu, return an EMPTY array [] rather than fabricating dishes. A wrong empty result is fine; invented dishes are not. For any dish whose allergen information is not CLEARLY stated in legible text, put every uncertain allergen in "allergens_uncertain" and leave "allergens_present" empty — never confidently guess allergens.

Each element:
{
  "name": string,
  "description": string | null,           // one short sentence; infer if missing
  "price": number | null,                 // EUR, null if not printed
  "category": ${DISH_CATEGORIES.map((c) => `"${c}"`).join(' | ')},
  "flavour_tags": {
    "mood_fit": ${MOOD_FITS.map((m) => `"${m}"`).join(' | ')},
    "richness": 1 | 2 | 3,
    "spice": 0 | 1 | 2 | 3,
    "portion": ${PORTIONS.map((p) => `"${p}"`).join(' | ')},
    "shareable": boolean,
    "texture": ${TEXTURES.map((t) => `"${t}"`).join(' | ')}
  },
  "diet_flags": { ${DIET_FLAGS.map((d) => `"${d}"`).join(', ')} },  // include ONLY the ones that clearly apply
  "ingredients": string[],                 // up to 6 key recognisable ingredients, e.g. "burrata", "samphire"
  "allergens_present": string[],           // EU allergens the dish clearly contains, from: ${EU_ALLERGENS.join(', ')}
  "allergens_uncertain": string[],         // EU allergens it MIGHT contain but you are not sure about
  "pairings": string[]                     // names of drinks ON THIS MENU that pair well
}

This input may be: a WEBSITE SCREENSHOT (often one dish per page: a name and an ingredient list, frequently NO price — that is fine, use null); a PHOTOGRAPHED MENU BOARD (angled, stylised fonts, ALL-CAPS category headers like BURGERS / SIDES / SAUCES / DRINKS, prices like "€10,95"); or PLAIN TEXT. Handle all of them.

Rules:
- Price is OPTIONAL. Many items (website dishes, sauces, drinks lists) have no price — use null, never invent one.
- Prices may use a COMMA decimal: "€10,95" means 10.95, "€8,-" means 8. Output a plain number (10.95), no currency symbol.
- Items listed under a category header (e.g. a list of sauces or drinks with no individual price) each become their OWN item, in the matching category, price null.
- Map headers to the closest category: BURGERS/mains->main, STARTERS->starter, SIDES->side, SAUCES->side, DRINKS/soft drinks->drink, DESSERTS->dessert; snacks->snack.
- Include drinks as their own items with category "drink".
- Only list an allergen under allergens_present when the text makes it clear; if unsure, use allergens_uncertain.
- Read EVERY item, even partly legible ones. Keep each element compact. Output the JSON array and nothing else.`;

const flavourSchema = z
  .object({
    mood_fit: z.enum(MOOD_FITS).optional(),
    richness: z.number().int().min(1).max(3).optional(),
    spice: z.number().int().min(0).max(3).optional(),
    portion: z.enum(PORTIONS).optional(),
    shareable: z.boolean().optional(),
    texture: z.enum(TEXTURES).optional(),
  })
  .partial();

const allergenEntry = z.object({
  present: z.boolean(),
  confidence: z.enum(['high', 'low']),
});

const dishSchema = z.object({
  name: z.string().min(1),
  description: z.string().nullish(),
  price: z.number().nullish(),
  category: z.enum(DISH_CATEGORIES),
  flavour_tags: flavourSchema.optional(),
  diet_flags: z.union([z.record(z.string(), z.boolean()), z.array(z.string())]).optional(),
  ingredients: z.array(z.string()).optional(),
  allergens_present: z.array(z.string()).optional(),
  allergens_uncertain: z.array(z.string()).optional(),
  // Backward compatible with the older per-allergen object shape.
  allergens: z.record(z.string(), allergenEntry).optional(),
  pairings: z.array(z.string()).optional(),
});

export interface ParsedDish {
  name: string;
  description: string | null;
  price: number | null;
  category: DishCategory;
  flavour_tags: FlavourTags;
  diet_flags: DietFlags;
  ingredients: string[];
  ai_allergens: AiAllergens; // all 14 present + confidence
  pairings: string[];
  parse_confidence: 'high' | 'low';
}

function normaliseIngredients(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    .map((x) => x.trim())
    .slice(0, 8);
}

export type ParseSource =
  | { kind: 'text'; text: string }
  | { kind: 'image'; base64: string; mediaType: string }
  | { kind: 'pdf'; base64: string };

// Rebuild the full 14-allergen suggestion from the compact arrays (or the legacy
// per-allergen object). Present → high; uncertain → flagged low so it sorts to
// the top for chef review; everything else defaults to absent + high. The chef
// still signs off every allergen, so a missing entry is never a safety gap.
function normaliseAllergens(raw: Record<string, unknown>): {
  allergens: AiAllergens;
  anyLow: boolean;
} {
  const norm = (v: unknown) => String(v).trim().toLowerCase();
  const presentSet = new Set(
    (Array.isArray(raw.allergens_present) ? raw.allergens_present : []).map(norm)
  );
  const uncertainSet = new Set(
    (Array.isArray(raw.allergens_uncertain) ? raw.allergens_uncertain : []).map(norm)
  );

  // Legacy object shape support.
  const legacy = (typeof raw.allergens === 'object' && raw.allergens
    ? raw.allergens
    : {}) as Record<string, { present?: boolean; confidence?: string }>;

  const out: AiAllergens = {};
  let anyLow = false;
  for (const a of EU_ALLERGENS) {
    let present = presentSet.has(a);
    let confidence: 'high' | 'low' = 'high';
    if (uncertainSet.has(a)) confidence = 'low';
    if (legacy[a]) {
      present = present || legacy[a].present === true;
      if (legacy[a].confidence === 'low') confidence = 'low';
    }
    if (confidence === 'low') anyLow = true;
    out[a] = { present, confidence };
  }
  return { allergens: out, anyLow };
}

function normaliseDietFlags(raw: unknown): DietFlags {
  const out: DietFlags = {};
  // Accept either a { flag: true } object or a ["vegan", ...] array.
  if (Array.isArray(raw)) {
    const set = new Set(raw.map((x) => String(x).trim().toLowerCase()));
    for (const d of DIET_FLAGS) if (set.has(d)) out[d] = true;
    return out;
  }
  const rec = (raw ?? {}) as Record<string, unknown>;
  for (const d of DIET_FLAGS) {
    if (rec[d] === true) out[d] = true;
  }
  return out;
}

// Strip ```json fences and grab the outermost JSON array if the model wrapped it.
function extractJson(text: string): string {
  let t = text.trim();
  t = t.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  const start = t.indexOf('[');
  const end = t.lastIndexOf(']');
  if (start !== -1 && end !== -1 && end > start) return t.slice(start, end + 1);
  return t;
}

function buildContent(sources: ParseSource[]): Anthropic.ContentBlockParam[] {
  const content: Anthropic.ContentBlockParam[] = [];
  for (const s of sources) {
    if (s.kind === 'text') {
      content.push({ type: 'text', text: `Menu text:\n${s.text}` });
    } else if (s.kind === 'image') {
      content.push({
        type: 'image',
        source: {
          type: 'base64',
          media_type: s.mediaType as 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif',
          data: s.base64,
        },
      });
    } else if (s.kind === 'pdf') {
      content.push({
        type: 'document',
        source: { type: 'base64', media_type: 'application/pdf', data: s.base64 },
      });
    }
  }
  return content;
}

// Recover every complete top-level {...} object from a (possibly truncated)
// array, so a response cut off mid-dish still yields the dishes that came
// through instead of throwing the whole menu away (Fix Pack 3 §6).
function recoverObjects(text: string): unknown[] {
  const s = extractJson(text);
  const objs: unknown[] = [];
  let depth = 0;
  let start = -1;
  let inStr = false;
  let esc = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === '{') {
      if (depth === 0) start = i;
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0 && start !== -1) {
        try {
          objs.push(JSON.parse(s.slice(start, i + 1)));
        } catch {
          /* skip unrecoverable chunk */
        }
        start = -1;
      }
    }
  }
  return objs;
}

// Last-resort fallback: extract a plain list of item names so the chef never
// faces an empty screen when text was clearly present (Fix Pack 3 §6).
async function extractDishNames(sources: ParseSource[]): Promise<string[]> {
  try {
    const content = buildContent(sources);
    content.push({
      type: 'text',
      text: 'List every dish and drink name you can read on this menu, one per line. Names only, no prices, no descriptions, no numbering.',
    });
    const resp = await getAnthropic().messages.create({
      model: MODEL,
      max_tokens: 2000,
      messages: [{ role: 'user', content }],
    });
    const text = resp.content[0]?.type === 'text' ? resp.content[0].text : '';
    return text
      .split('\n')
      .map((l) => l.replace(/^[-*\d.)\s]+/, '').trim())
      .filter((l) => l.length > 1 && l.length < 120)
      .slice(0, 80);
  } catch {
    return [];
  }
}

function mapItems(arr: unknown[]): ParsedDish[] {
  return arr.map((item): ParsedDish => {
    const parsed = dishSchema.safeParse(item);
    const raw = (item ?? {}) as Record<string, unknown>;
    const { allergens, anyLow } = normaliseAllergens(raw);

    if (!parsed.success) {
      const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name : 'Untitled item';
      const category = (DISH_CATEGORIES as readonly string[]).includes(raw.category as string)
        ? (raw.category as DishCategory)
        : 'main';
      return {
        name,
        description: typeof raw.description === 'string' ? raw.description : null,
        price: typeof raw.price === 'number' ? raw.price : null,
        category,
        flavour_tags: {},
        diet_flags: normaliseDietFlags(raw.diet_flags),
        ingredients: normaliseIngredients(raw.ingredients),
        ai_allergens: allergens,
        pairings: Array.isArray(raw.pairings) ? (raw.pairings as string[]) : [],
        parse_confidence: 'low',
      };
    }

    const d = parsed.data;
    return {
      name: d.name,
      description: d.description ?? null,
      price: d.price ?? null,
      category: d.category,
      flavour_tags: (d.flavour_tags ?? {}) as FlavourTags,
      diet_flags: normaliseDietFlags(d.diet_flags),
      ingredients: normaliseIngredients(d.ingredients),
      ai_allergens: allergens,
      pairings: d.pairings ?? [],
      parse_confidence: anyLow ? 'low' : 'high',
    };
  });
}

function draftsFromNames(names: string[]): ParsedDish[] {
  const { allergens } = normaliseAllergens({});
  return names.map((name) => ({
    name,
    description: null,
    price: null,
    category: 'main' as DishCategory,
    flavour_tags: {},
    diet_flags: {},
    ingredients: [],
    ai_allergens: allergens,
    pairings: [],
    parse_confidence: 'low' as const,
  }));
}

export interface SourceResult {
  dishes: ParsedDish[];
  readable: boolean; // false only if even text extraction found nothing
}

// Parse ONE source in isolation (Fix Pack A2): a single bad image can't zero the
// batch. Structured parse first, then per-image text fallback to draft dishes,
// so a legible image never yields nothing. Logs each stage for diagnosis (A1).
export async function parseOneSource(source: ParseSource, label: string): Promise<SourceResult> {
  const content = buildContent([source]);
  content.push({ type: 'text', text: 'Extract every item now. JSON array only.' });

  let rawText = '[]';
  try {
    const resp = await getAnthropic().messages.create({
      model: MODEL,
      max_tokens: 8000,
      system: SYSTEM,
      messages: [{ role: 'user', content }],
    });
    rawText = resp.content[0]?.type === 'text' ? resp.content[0].text : '[]';
  } catch (err) {
    console.error(`[parse:${label}] vision call failed:`, err);
  }
  console.log(`[parse:${label}] raw(${rawText.length}): ${rawText.slice(0, 300).replace(/\s+/g, ' ')}`);

  let arr: unknown[] = [];
  try {
    const j = JSON.parse(extractJson(rawText));
    arr = Array.isArray(j) ? j : [];
  } catch {
    arr = recoverObjects(rawText);
  }
  const dishes = mapItems(arr);
  console.log(
    `[parse:${label}] json-items=${arr.length} mapped=${dishes.length} names=[${dishes
      .map((d) => d.name)
      .join(' | ')}]`
  );
  if (dishes.length > 0) return { dishes, readable: true };

  // Structured parse produced nothing — fall back to a plain name list.
  const names = await extractDishNames([source]);
  console.log(`[parse:${label}] text-fallback names=${names.length}`);
  const drafts = draftsFromNames(names);
  return { dishes: drafts, readable: drafts.length > 0 };
}
