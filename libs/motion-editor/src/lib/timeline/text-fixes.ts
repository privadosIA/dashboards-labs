import { moveCut, moveLine, type Script, type SongMap } from '@lab/animation-core';

import { textBlocks } from './text-lanes';

/** What `fixTexts` did: the script it leaves and how many texts it moved to another piece and how many pieces it made longer. */
export interface TextFix {
  readonly script: Script;
  readonly moved: number;
  readonly extended: number;
}

/** The key a text is marked by: its words and where it starts, so the mark outlives the order of the lines. */
export const markKey = (b: { readonly text: string; readonly start: number }): string => `${b.text}@${b.start.toFixed(2)}`;

const NO_MARKS: ReadonlySet<string> = new Set();

/**
 * Puts right every text the lanes mark: one that mostly sounds in another piece goes to that piece (as it is, so a line of the song keeps its
 * word by word animation), and a piece that cuts a text off is made longer when the next piece can give that time up. It never changes a text,
 * moves a text twice, or leaves a script that does not cover the song as it did. Without anything to do it returns the script it was given.
 */
export function fixTexts(script: Script, map: Pick<SongMap, 'words'>, marked: ReadonlySet<string> = NO_MARKS): TextFix {
  let s = script;
  let moved = 0;
  let extended = 0;
  const done = new Set<string>();
  for (let round = 0; round < 4; round++) {
    let changed = false;
    for (let guard = 0; guard < 500; guard++) {
      const b = textBlocks(s, map).find((x) => x.outside && x.target && !done.has(`${x.text}@${x.start}`));
      if (!b) break;
      done.add(`${b.text}@${b.start}`);
      const next = moveLine(s, s.pieces.findIndex((p) => p.id === b.piece), b.n, s.pieces.findIndex((p) => p.id === b.target), map);
      if (next === s) continue;
      s = next;
      moved++;
      changed = true;
    }
    for (const b of textBlocks(s, map)) {
      if (!b.cut) continue;
      const k = s.pieces.findIndex((p) => p.id === b.piece);
      const next = moveCut(s, k, b.end);
      if (next !== s && next.pieces[k].end >= b.end - 0.005) {
        s = next;
        extended++;
        changed = true;
      }
    }
    // A text the person marked that the lanes do not mark: its piece is made to cover all of it, from its start or to its end, when the neighbours can give the time.
    for (const b of textBlocks(s, map)) {
      if (!marked.has(markKey(b)) || b.outside || b.cut) continue;
      const k = s.pieces.findIndex((p) => p.id === b.piece);
      const piece = s.pieces[k];
      if (b.end > piece.end + 0.005) {
        const next = moveCut(s, k, b.end);
        if (next !== s && next.pieces[k].end >= b.end - 0.005) {
          s = next;
          extended++;
          changed = true;
        }
      }
      if (b.start < s.pieces[k].start - 0.005 && k > 0) {
        const next = moveCut(s, k - 1, b.start);
        if (next !== s && next.pieces[k].start <= b.start + 0.005) {
          s = next;
          extended++;
          changed = true;
        }
      }
    }
    if (!changed) break;
  }
  return { script: s, moved, extended };
}
