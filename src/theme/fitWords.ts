/** Width of the display font's letters (Syne ExtraBold), in parts of the font size. Measured from the font. */
const WIDTHS: [number, string][] = [
  [0.4, 'ijlI.,’\''],
  [0.55, 'r'],
  [0.65, 'ft'],
  [0.85, 's'],
  [0.95, 'vzgkyL'],
  [1, 'cehnouxJ'],
  [1.1, 'bdqpaTSY'],
  [1.2, 'ABEFVXKPZ'],
  [1.35, 'CDHNURGOQ'],
  [1.65, 'wMm'],
  [1.9, 'W'],
];
const width = new Map(WIDTHS.flatMap(([w, letters]) => [...letters].map((c) => [c, w] as const)));

const wordWidth = (word: string) => [...word.normalize('NFD').replace(/[\u0300-\u036f]/g, '')].reduce((sum, c) => sum + (width.get(c) ?? 1), 0);

/**
 * The font size at which the longest word still fits on one line, so "Carbonara" never breaks into "Carbonar / a".
 * `size` is the size to use when there's room, `room` the width in points, `scale` how much the phone enlarges text.
 */
export function fitWords(text: string, size: number, room: number, scale = 1): number {
  const longest = Math.max(1, ...text.split(/[\s-]+/).map(wordWidth));
  return Math.max(16, Math.min(size, Math.floor(room / scale / longest)));
}
