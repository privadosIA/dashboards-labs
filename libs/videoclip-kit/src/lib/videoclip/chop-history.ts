import type { Texts } from '../core/texts';
import type { Chop, ChopEdit } from '../port/model';

/**
 * One hand edit of the cuts, with what undoes it and what does it again. The server keeps no history, but every operation of `chop/edit` has an exact inverse made of the same operations, so the page
 * keeps these for the visit. The times come from chops the server drew (the one before the edit and the one after), so they are on a frame, and `noSnap` makes the server keep a cut where it is put.
 */
export interface HistoryEntry {
  op: ChopEdit['op'];
  /** The piece the edit was about, numbered as it was then: the numbers hold while nothing but this history changes the chop. */
  piece: number;
  undo: ChopEdit;
  redo: ChopEdit;
}

/** What a step of the history did, for the sentence the window says: the entry and which way it went. */
export interface HistoryStep {
  kind: 'did' | 'undid' | 'redid';
  op: ChopEdit['op'];
  piece: number;
  /** How many prompts the song had before the step, to say how many the server dropped. */
  promptsBefore: number;
}

/** The entry for `edit` of the chop `before`, which the server answered with the chop `after`. */
export function entryOf(edit: ChopEdit, before: Chop, after: Chop): HistoryEntry {
  const n = edit.piece;
  const at = (chop: Chop, piece: number): number => chop.pieces[piece - 1]?.start ?? 0;
  switch (edit.op) {
    case 'move':
      return { op: 'move', piece: n, undo: { op: 'move', piece: n, at: at(before, n), noSnap: true }, redo: { op: 'move', piece: n, at: at(after, n), noSnap: true } };
    case 'split':
      return { op: 'split', piece: n, undo: { op: 'join', piece: n }, redo: { op: 'split', piece: n, at: at(after, n + 1), noSnap: true } };
    case 'join':
      return { op: 'join', piece: n, undo: { op: 'split', piece: n, at: at(before, n + 1), noSnap: true }, redo: { op: 'join', piece: n } };
    case 'delete_cut':
      return { op: 'delete_cut', piece: n, undo: { op: 'split', piece: n - 1, at: at(before, n), noSnap: true }, redo: { op: 'delete_cut', piece: n } };
  }
}

/** The pieces of a chop as a string: two chops with the same one have the same cuts, which is all an inverse depends on. */
export function fingerprint(chop: Chop | null): string | null {
  return chop ? chop.pieces.map((p) => `${p.start}-${p.end}`).join('|') : null;
}

type HistoryTexts = Texts['chop']['adjust']['history'];
const KEY = { move: 'move', split: 'split', join: 'join', delete_cut: 'deleteCut' } as const;

/** What an entry did, as the label of the button that takes it back or does it again ("joined pieces 2 and 3"). */
export function whatOf(entry: HistoryEntry, t: HistoryTexts): string {
  return t.what[KEY[entry.op]](entry.piece);
}

/**
 * The sentence that says what a step did and what the pieces are now, from the chop as it is after it ("Joined pieces 2 and 3: piece 2 is now 5.6 s to 18.4 s"). The numbers are the ones of
 * the step (the history holds while the chop is the one the edits left), so the spans are read from the chop on screen.
 */
export function sentenceOf(step: HistoryStep, chop: Chop | null, t: HistoryTexts, format: (seconds: number) => string): string | null {
  if (!chop) return null;
  const span = (n: number): [string, string] => {
    const p = chop.pieces[n - 1];
    return p ? [format(p.start), format(p.end)] : ['–', '–'];
  };
  const n = step.piece;
  if (step.kind === 'undid') {
    switch (step.op) {
      case 'move':
        return t.undid.move(n, span(n)[0]);
      case 'split':
        return t.undid.split(n, ...span(n));
      case 'join':
        return t.undid.join(n);
      case 'delete_cut':
        return t.undid.deleteCut(n);
    }
  }
  switch (step.op) {
    case 'move':
      return t.did.move(n, span(n)[0]);
    case 'split':
      return t.did.split(n);
    case 'join':
      return t.did.join(n, ...span(n));
    case 'delete_cut':
      return t.did.deleteCut(n, ...span(n - 1));
  }
}
