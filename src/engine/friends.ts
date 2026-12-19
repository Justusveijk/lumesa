/** A friend's latest visit to the place on screen, as the server sends it (friends_here, 0016). */
export type FriendVisit = { name: string; dish: string; verdict: 'right' | 'wrong' | null; at: string };

/** Keeps only well-formed entries, at most five. Never trust the server's shape blindly. */
export function cleanFriendVisits(raw: unknown): FriendVisit[] {
  if (!Array.isArray(raw)) return [];
  const out: FriendVisit[] = [];
  for (const item of raw) {
    const r = (item ?? {}) as Record<string, unknown>;
    const name = typeof r.name === 'string' ? r.name.trim() : '';
    const dish = typeof r.dish === 'string' ? r.dish.trim() : '';
    if (!name || !dish) continue;
    const verdict = r.verdict === 'right' || r.verdict === 'wrong' ? r.verdict : null;
    out.push({ name: name.slice(0, 40), dish: dish.slice(0, 80), verdict, at: typeof r.at === 'string' ? r.at : '' });
    if (out.length === 5) break;
  }
  return out;
}

/** "Anna had the ossobuco and loved it." */
export function friendLine(f: FriendVisit): string {
  const how = f.verdict === 'right' ? ' and loved it' : f.verdict === 'wrong' ? ', not their favourite' : '';
  return `${f.name} had the ${f.dish}${how}.`;
}

/** The one line on the pick screen: "Anna was here" / "Anna and Tom were here" / "Anna and 2 friends were here". */
export function friendsHereTitle(list: FriendVisit[]): string {
  if (list.length === 0) return '';
  if (list.length === 1) return `${list[0].name} was here`;
  if (list.length === 2) return `${list[0].name} and ${list[1].name} were here`;
  return `${list[0].name} and ${list.length - 1} friends were here`;
}
