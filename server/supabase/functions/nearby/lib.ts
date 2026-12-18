// The parts of nearby that can be tested without a server.
import { cleanDishes, parseAnswer } from "../_shared/menu.ts";

/**
 * The area a spot is in: a square of 0.02 degree (about 2.2 by 1.4 km in the Netherlands, a
 * neighbourhood), named by its south-west corner. Smaller than a city district on purpose: a
 * larger square sent "Utrecht centrum" to Bunnik in the first test.
 */
export const CELL = 0.02;
export function cellOf(lat: number, lng: number) {
  const a = Math.floor(lat / CELL + 1e-9) * CELL, b = Math.floor(lng / CELL + 1e-9) * CELL;
  return { cell: `${a.toFixed(2)},${b.toFixed(2)}`, south: a, west: b, north: a + CELL, east: b + CELL };
}

/** Which meal a menu found online is for. Anything the model can't tell is "unknown". */
export const MEALS = ["dinner", "lunch", "breakfast", "all-day", "unknown"] as const;
export type Meal = (typeof MEALS)[number];

export type Found = { dishes: ReturnType<typeof cleanDishes>; sharing: boolean; url: string; meal: Meal };

/** The text the model wrote after its last search: that is the answer. */
export function finalText(content: unknown): string {
  const blocks = Array.isArray(content) ? (content as { type?: string; text?: string }[]) : [];
  let from = 0;
  blocks.forEach((b, i) => {
    if (b?.type !== "text") from = i + 1;
  });
  return blocks.slice(from).map((b) => (typeof b?.text === "string" ? b.text : "")).join("");
}

/** A menu only counts when it names its page and has enough food on it to choose from. */
export function acceptable(text: string): Found | null {
  const parsed = parseAnswer(text) as (ReturnType<typeof parseAnswer> & { url?: unknown; meal?: unknown; current?: unknown }) | null;
  if (!parsed || parsed.isMenu !== true || !Array.isArray(parsed.dishes)) return null;
  // The model says the menu it found is from an earlier season or year: better none than a wrong one.
  if (parsed.current === false) return null;
  const url = typeof parsed.url === "string" && /^https?:\/\/[^\s]{4,}$/i.test(parsed.url) ? parsed.url.slice(0, 500) : "";
  if (!url) return null;
  // A dish listed twice on a page (or on two pages) is kept once.
  const seen = new Set<string>();
  const dishes = cleanDishes(parsed.dishes).filter((d) => {
    const key = `${d.section}:${d.name.toLowerCase().replace(/\s+/g, " ")}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (dishes.filter((d) => d.section !== "drink").length < 6) return null;
  const meal: Meal = (MEALS as readonly string[]).includes(parsed.meal as string) ? (parsed.meal as Meal) : "unknown";
  return { dishes, sharing: parsed.sharing === true, url, meal };
}

