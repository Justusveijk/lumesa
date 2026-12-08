// The parts of nearby that can be tested without a server.
import { cleanDishes, parseAnswer } from "../_shared/menu.ts";

/** The area a spot is in: a square of 0.1 degree, named by its south-west corner. */
export function cellOf(lat: number, lng: number) {
  const a = Math.floor(lat * 10) / 10, b = Math.floor(lng * 10) / 10;
  return { cell: `${a.toFixed(1)},${b.toFixed(1)}`, south: a, west: b, north: a + 0.1, east: b + 0.1 };
}

export type Found = { dishes: ReturnType<typeof cleanDishes>; sharing: boolean; url: string };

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
  const parsed = parseAnswer(text) as (ReturnType<typeof parseAnswer> & { url?: unknown }) | null;
  if (!parsed || parsed.isMenu !== true || !Array.isArray(parsed.dishes)) return null;
  const url = typeof parsed.url === "string" && /^https?:\/\/[^\s]{4,}$/i.test(parsed.url) ? parsed.url.slice(0, 500) : "";
  if (!url) return null;
  const dishes = cleanDishes(parsed.dishes);
  if (dishes.filter((d) => d.section !== "drink").length < 6) return null;
  return { dishes, sharing: parsed.sharing === true, url };
}

