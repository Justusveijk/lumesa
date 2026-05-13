import { getAnthropic } from './anthropic';

const PARSE_PROMPT = `You are extracting structured menu data. The user has uploaded a restaurant menu. For every dish, drink, and item you can identify, output a JSON array. Each item:
{
  "name": "string",
  "description": "string (one sentence, infer if missing)",
  "price": number (EUR, null if not visible),
  "category": "starter" | "main" | "dessert" | "side" | "drink_wine" | "drink_cocktail" | "drink_beer" | "drink_nonalc" | "other",
  "flavor_tags": string[] (from: umami, spicy, rich, fresh, sweet, savory, light, hearty, smoky, citrusy, earthy, briny, herbal),
  "dietary_tags": string[] (from: vegetarian, vegan, gluten_free, dairy_free, contains_nuts, contains_pork, contains_seafood, contains_alcohol),
  "hunger_fit": "light" | "medium" | "hungry",
  "ingredients": string[] (the key recognisable ingredients, max 6 per dish, in their natural form e.g. "burrata", "labneh", "shiso"),
  "pairing_hint": "string (free text)"
}
Output ONLY the JSON array. No preamble, no markdown fences.`;

export interface ParsedDish {
  name: string;
  description: string;
  price: number | null;
  category: string;
  flavor_tags: string[];
  dietary_tags: string[];
  hunger_fit: string;
  ingredients: string[];
  pairing_hint: string;
}

export async function parseMenuText(text: string): Promise<ParsedDish[]> {
  const resp = await getAnthropic().messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 4096,
    messages: [
      {
        role: 'user',
        content: `${PARSE_PROMPT}\n\nMenu text:\n${text}`,
      },
    ],
  });

  const raw = resp.content[0].type === 'text' ? resp.content[0].text.trim() : '[]';
  return JSON.parse(raw) as ParsedDish[];
}

export async function parseMenuImage(base64Data: string, mimeType: string): Promise<ParsedDish[]> {
  const mediaType = mimeType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';

  const resp = await getAnthropic().messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 4096,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: { type: 'base64', media_type: mediaType, data: base64Data },
          },
          { type: 'text', text: PARSE_PROMPT },
        ],
      },
    ],
  });

  const raw = resp.content[0].type === 'text' ? resp.content[0].text.trim() : '[]';
  return JSON.parse(raw) as ParsedDish[];
}

export async function parseMenuPdf(base64Data: string): Promise<ParsedDish[]> {
  const resp = await getAnthropic().messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 4096,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'document',
            source: { type: 'base64', media_type: 'application/pdf', data: base64Data },
          },
          { type: 'text', text: PARSE_PROMPT },
        ],
      },
    ],
  });

  const raw = resp.content[0].type === 'text' ? resp.content[0].text.trim() : '[]';
  return JSON.parse(raw) as ParsedDish[];
}
