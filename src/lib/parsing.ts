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

const SYSTEM = `You extract structured data from restaurant menus for an allergen-aware recommender. Return STRICT JSON ONLY: a single array, no prose, no markdown fences.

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
  "diet_flags": { ${DIET_FLAGS.map((d) => `"${d}": boolean`).join(', ')} },
  "ingredients": string[],                 // up to 6 key recognisable ingredients, natural form e.g. "burrata", "samphire"
  "allergens": {
    // ALL 14 EU allergens. present = does the dish contain it.
    // confidence = "high" only when you are sure from the menu text,
    // otherwise "low". Be conservative: if unsure, use "low".
    ${EU_ALLERGENS.map((a) => `"${a}": { "present": boolean, "confidence": "high" | "low" }`).join(',\n    ')}
  },
  "pairings": string[]                     // names of drinks ON THIS MENU that pair well
}

Rules: include drinks as their own items with category "drink". Never invent allergens you cannot justify, but flag anything uncertain as "low" confidence so a chef reviews it. Output the JSON array and nothing else.`;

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
  diet_flags: z.record(z.string(), z.boolean()).optional(),
  ingredients: z.array(z.string()).optional(),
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

// Normalise the model's allergen object into all 14, defaulting anything the
// model omitted to absent + high (the chef still confirms every allergen, so a
// missing entry is not a safety gap — only genuine "low" flags demand attention).
function normaliseAllergens(raw: unknown): {
  allergens: AiAllergens;
  anyLow: boolean;
} {
  const out: AiAllergens = {};
  let anyLow = false;
  const rec = (raw ?? {}) as Record<string, { present?: boolean; confidence?: string }>;
  for (const a of EU_ALLERGENS) {
    const entry = rec[a];
    const present = entry?.present === true;
    const confidence = entry?.confidence === 'low' ? 'low' : entry ? 'high' : 'high';
    if (confidence === 'low') anyLow = true;
    out[a] = { present, confidence: confidence as 'high' | 'low' };
  }
  return { allergens: out, anyLow };
}

function normaliseDietFlags(raw: unknown): DietFlags {
  const out: DietFlags = {};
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

export async function parseMenu(sources: ParseSource[]): Promise<ParsedDish[]> {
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
  content.push({ type: 'text', text: 'Extract every item now. JSON array only.' });

  const resp = await getAnthropic().messages.create({
    model: MODEL,
    max_tokens: 8000,
    system: SYSTEM,
    messages: [{ role: 'user', content }],
  });

  const rawText = resp.content[0]?.type === 'text' ? resp.content[0].text : '[]';

  let arr: unknown;
  try {
    arr = JSON.parse(extractJson(rawText));
  } catch {
    // Whole response unparseable: don't crash, return nothing to salvage.
    console.error('Menu parse: unparseable model output');
    return [];
  }
  if (!Array.isArray(arr)) return [];

  return arr.map((item): ParsedDish => {
    const parsed = dishSchema.safeParse(item);
    const raw = (item ?? {}) as Record<string, unknown>;
    const { allergens, anyLow } = normaliseAllergens(raw.allergens);

    if (!parsed.success) {
      // Malformed dish → keep it but mark low so the chef gives it a hard look.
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
      // Low if any allergen was uncertain, so it sorts up for review.
      parse_confidence: anyLow ? 'low' : 'high',
    };
  });
}
