// The parts of find-place that can be tested without a server.
import { nameKey, parseAnswer } from "../_shared/menu.ts";

/** Links Lumesa reads, and where their public oEmbed answer is. Anything else is refused (no open fetcher). */
export function oembedFor(link: string): { source: "tiktok" | "instagram"; url: string } | null {
  let u: URL;
  try {
    u = new URL(link.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
  const clean = `https://${u.hostname}${u.pathname}`;
  if (host === "tiktok.com" || host === "vm.tiktok.com" || host === "vt.tiktok.com") {
    return { source: "tiktok", url: `https://www.tiktok.com/oembed?url=${encodeURIComponent(clean)}` };
  }
  if (host === "instagram.com" && /^\/(reel|reels|p|tv)\/[A-Za-z0-9_-]+/.test(u.pathname)) {
    // Tokenless since June 2026 (Meta oEmbed APIs).
    return { source: "instagram", url: `https://graph.facebook.com/v25.0/instagram_oembed?url=${encodeURIComponent(clean)}` };
  }
  return null;
}

/** What the video gives to go on: its words from oEmbed, and what the phone heard and read in it. */
export type Clues = { caption: string; author: string; transcript: string; frameText: string };

export type Candidate = { name: string; city: string; area: string; sure: "high" | "medium" | "low" };

const clip = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");

export const CANDIDATE_PROMPT = (c: Clues) => `A person saw this video about food and wants to know which restaurant, café or bar it shows.
Find the place from these clues only. Never guess a place that the clues don't point to.

Caption: ${c.caption || "(none)"}
Account that posted it: ${c.author || "(unknown)"}
What is said in the video: ${c.transcript || "(nothing heard)"}
Text seen in the video (signs, menus, stickers): ${c.frameText || "(none)"}

Answer with ONLY a JSON object: {"places": [{"name": "...", "city": "...", "area": "...", "sure": "high"}]}
- At most 3 places, the most likely first. "name" exactly as the place calls itself.
- "city" and "area" (neighbourhood or street) only when the clues give them, otherwise "".
- "sure": "high" when a clue names the place outright, "medium" when it is strongly implied, "low" otherwise.
- The account's own name counts only when it is clearly the restaurant's own account.
- No place in the clues: {"places": []}.`;

export function parseCandidates(text: string): Candidate[] {
  const parsed = parseAnswer(text) as { places?: unknown } | null;
  const list = Array.isArray(parsed?.places) ? (parsed!.places as Record<string, unknown>[]) : [];
  const seen = new Set<string>();
  const out: Candidate[] = [];
  for (const p of list) {
    const name = clip(p?.name, 120);
    const key = nameKey(name);
    if (key.length < 2 || seen.has(key)) continue;
    seen.add(key);
    const sure = p?.sure === "high" || p?.sure === "medium" ? p.sure : "low";
    out.push({ name, city: clip(p?.city, 80), area: clip(p?.area, 80), sure });
    if (out.length === 3) break;
  }
  return out;
}

/**
 * How alike two place names are, 0 to 1: shared character pairs (Dice coefficient) on the names
 * without accents, case or punctuation, so "Café de Klos" matches "Cafe De Klos Amsterdam".
 */
export function nameMatch(a: string, b: string): number {
  const x = nameKey(a), y = nameKey(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  if (x.length >= 4 && (y.includes(x) || x.includes(y))) return 0.9;
  const pairs = (s: string) => {
    const m = new Map<string, number>();
    for (let i = 0; i < s.length - 1; i++) m.set(s.slice(i, i + 2), (m.get(s.slice(i, i + 2)) ?? 0) + 1);
    return m;
  };
  const px = pairs(x), py = pairs(y);
  let both = 0;
  for (const [k, n] of px) both += Math.min(n, py.get(k) ?? 0);
  return (2 * both) / Math.max(1, x.length - 1 + y.length - 1);
}

export type Place = { id: string; name: string; address: string; lat: number; lng: number };
export type Match = Place & { matched: string; score: number; sure: Candidate["sure"] };

/** The best real place for each candidate, kept only when the names really match, best first. */
export function rank(found: { candidate: Candidate; places: Place[] }[], min = 0.55): Match[] {
  const weight = { high: 1, medium: 0.85, low: 0.7 };
  const out: Match[] = [];
  const ids = new Set<string>();
  for (const { candidate, places } of found) {
    const best = places
      .map((p) => ({ p, s: nameMatch(candidate.name, p.name) }))
      .filter((m) => m.s >= min && !ids.has(m.p.id))
      .sort((a, b) => b.s - a.s)[0];
    if (!best) continue;
    ids.add(best.p.id);
    out.push({ ...best.p, matched: candidate.name, score: Math.round(best.s * weight[candidate.sure] * 100) / 100, sure: candidate.sure });
  }
  return out.sort((a, b) => b.score - a.score);
}
