import type { Texts } from '../core/texts';
import type { Chop, ChopLine, ChopLineEdit } from '../port/model';

/**
 * One change of the lines of a piece, with what takes it back and what does it again. The server keeps no history of the lines, but each of its operations (`chop/lines`) has an inverse made of the same
 * operations: a corrected text is corrected again with the old one, an added line is deleted, a deleted line is added again with its text and its times. The page keeps these for the visit, as it does for the cuts.
 */
export interface LineStep {
  kind: 'edit' | 'delete' | 'add' | 'retime';
  /** The piece, numbered as it was then: the numbers hold while the cuts do not change (the history is only good for the cuts it was made on). */
  piece: number;
  /** The text of the line the step was about, for the label of the button. */
  text: string;
  /** The operations, in order, that take the step back and that do it again. */
  undo: readonly ChopLineEdit[];
  redo: readonly ChopLineEdit[];
}

const lineOf = (chop: Chop, piece: number, line: number): ChopLine | undefined => chop.pieces[piece - 1]?.lines[line - 1];
/**
 * The operation that puts a line back. A line can be sung across a cut, so its times can reach outside the piece the server keeps it in, and `add` refuses times outside the piece: they are cut to the piece
 * (the part of the line this piece holds), and when nothing is left the times are left out and the server uses the gap between the neighbours.
 */
const addBack = (chop: Chop, piece: number, after: number, line: ChopLine): ChopLineEdit => {
  const p = chop.pieces[piece - 1];
  const start = p ? Math.max(line.start, p.start) : line.start;
  const end = p ? Math.min(line.end, p.end) : line.end;
  return { op: 'add', piece, after, text: line.text, ...(end > start ? { start, end } : {}) };
};

/** The step for `edit` on the chop `before`, which the server answered with the chop `after`; null when the lines it needs are not there. */
export function lineStepOf(edit: ChopLineEdit, before: Chop, after: Chop): LineStep | null {
  switch (edit.op) {
    case 'edit': {
      const old = lineOf(before, edit.piece, edit.line);
      return old ? { kind: 'edit', piece: edit.piece, text: old.text, undo: [{ op: 'edit', piece: edit.piece, line: edit.line, text: old.text }], redo: [edit] } : null;
    }
    case 'delete': {
      const old = lineOf(before, edit.piece, edit.line);
      return old ? { kind: 'delete', piece: edit.piece, text: old.text, undo: [addBack(before, edit.piece, edit.line - 1, old)], redo: [edit] } : null;
    }
    case 'add': {
      const made = lineOf(after, edit.piece, edit.after + 1);
      return made ? { kind: 'add', piece: edit.piece, text: made.text, undo: [{ op: 'delete', piece: edit.piece, line: edit.after + 1 }], redo: [addBack(after, edit.piece, edit.after, made)] } : null;
    }
  }
}

/**
 * The step of giving a line other times, which is two operations (the line is added again with its times, then the old one is deleted): `line` is where it was, `before` and `after` the chop
 * around the pair. Undoing deletes the new line and puts the old one back; doing it again adds the new one and deletes the old.
 */
export function retimeStepOf(piece: number, line: number, before: Chop, after: Chop): LineStep | null {
  const old = lineOf(before, piece, line);
  const made = lineOf(after, piece, line);
  if (!old || !made) return null;
  return {
    kind: 'retime',
    piece,
    text: old.text,
    undo: [{ op: 'delete', piece, line }, addBack(before, piece, line - 1, old)],
    redo: [addBack(after, piece, line, made), { op: 'delete', piece, line }],
  };
}

type LineTexts = Texts['chop']['adjust']['lineEdit'];

/** What a step did, as the label of the button that takes it back or does it again (“deleted “Con cada acorde…””): the text of its line, cut when it is long. */
export function lineWhatOf(step: LineStep, t: LineTexts): string {
  const text = step.text.length > 28 ? `${step.text.slice(0, 27)}…` : step.text;
  return t.what[step.kind](text);
}
