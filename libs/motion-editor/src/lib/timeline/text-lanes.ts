import { isScenePiece, lineEnd, lineStart, lineText, type Script, type SongMap } from '@lab/animation-core';

const EPS = 1e-6;

/** A text may run this many seconds past the end of its piece before it counts as cut. */
const CUT_TOLERANCE = 0.05;

/** One text (a line of a piece) as the timeline draws it: its own lane, from when it appears to when it goes. */
export interface TextBlock {
  /** The piece that shows it. */
  readonly piece: string;
  /** The place of the text in the `lines` of its piece. */
  readonly n: number;
  readonly text: string;
  readonly start: number;
  readonly end: number;
  /** Most of the text sounds outside its piece, so the preview does not draw it (the piece is over before it starts, or soon after). */
  /** The text split around its keyword (the first word that is it, ignoring case and the marks around it), as the preview marks it; `null` without one. */
  readonly keyword: { readonly before: string; readonly word: string; readonly after: string } | null;
  readonly outside: boolean;
  /** Not mostly outside, but the text goes on after its piece is over: the preview cuts it where the piece ends. */
  readonly cut: boolean;
  /** The piece the text mostly sounds in, when it is not its own: where it can be moved. */
  readonly target?: string;
}

/** How many seconds of the span `start`–`end` the piece lasts through. */
const overlap = (p: { readonly start: number; readonly end: number }, start: number, end: number): number => Math.max(0, Math.min(end, p.end) - Math.max(start, p.start));

/** Splits `text` around the first word that is `keyword`, the way the preview picks the word it draws in the accent colour. */
export function splitKeyword(text: string, keyword: string | undefined): { before: string; word: string; after: string } | null {
  const key = (keyword ?? '').trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase();
  if (!key) return null;
  for (const m of text.matchAll(/[\p{L}\p{N}]+/gu)) {
    if (m[0].toLowerCase() === key) return { before: text.slice(0, m.index), word: m[0], after: text.slice(m.index! + m[0].length) };
  }
  return null;
}

/** Every text of the script, in the order they appear on screen (the ones that start together keep the order of the script). */
export function textBlocks(script: Script, map: Pick<SongMap, 'words'>): TextBlock[] {
  const out: TextBlock[] = [];
  for (const p of script.pieces) {
    (p.lines ?? []).forEach((l, n) => {
      const start = lineStart(l, map) ?? p.start;
      const end = Math.max(lineEnd(l, map) ?? p.end, start);
      const own = overlap(p, start, end);
      // The preview draws a text only while its piece lasts: one that mostly sounds outside its piece is not seen (or barely).
      const outside = end - start > EPS ? own < (end - start) / 2 - EPS : start < p.start - EPS || start >= p.end - EPS;
      const cut = !outside && end > p.end + CUT_TOLERANCE;
      let target: string | undefined;
      let best = own;
      if (outside) {
        for (const q of script.pieces) {
          if (q === p || isScenePiece(q)) continue;
          const o = end - start > EPS ? overlap(q, start, end) : start >= q.start - EPS && start < q.end - EPS ? 1 : 0;
          if (o > best + EPS) {
            best = o;
            target = q.id;
          }
        }
      }
      out.push({ piece: p.id, n, text: lineText(l, map), start, end, keyword: splitKeyword(lineText(l, map), l.keyword), outside, cut, ...(target ? { target } : {}) });
    });
  }
  return out.sort((a, b) => a.start - b.start);
}
