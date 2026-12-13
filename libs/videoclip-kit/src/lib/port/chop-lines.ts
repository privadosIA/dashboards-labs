import type { Chop, ChopLine, ChopLineEdit, ChopPiece } from './model';
import { VideoclipFailed } from './port';

/** The most letters a line can have (`maxLength` of `text` in the contract). */
export const MAX_LINE_LETTERS = 300;
/** The least room, in seconds, that an added line with no times needs between its neighbours. */
export const MIN_LINE_GAP = 0.3;

const round = (n: number): number => Math.round(n * 100) / 100;

const refuse = (message: string): never => {
  throw new VideoclipFailed('refused', 422, message);
};

/** The text the server keeps: its whitespace made single spaces and trimmed. Empty and over-long texts are refused. */
export function cleanLineText(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return refuse('the text of the line is empty');
  if ([...clean].length > MAX_LINE_LETTERS) return refuse(`the text of a line is up to ${MAX_LINE_LETTERS} letters`);
  return clean;
}

/**
 * A change of the lines of a piece, with the rules of the contract (`POST …/chop/lines`): `piece` and `line` count from 1, a corrected line keeps its start and end, an added line takes the times it is given (both, inside the piece) or the gap between its neighbours
 * (refused when it is under 0.3 s), the corrected or added line is `edited` and `heard: yes`, a deleted line leaves a gap (the cuts and the length of the piece do not change) and the piece is `doubtful` only if another of its lines still is.
 * Used by the in-memory adapter; the server does it for the real one. Throws a `422` refusal and changes nothing.
 */
export function applyLineEdit(chop: Chop, edit: ChopLineEdit): Chop {
  const i = edit.piece - 1;
  const piece = chop.pieces[i];
  if (!piece) return refuse(`the chop has no piece ${edit.piece}`);
  const lines = [...piece.lines];

  if (edit.op === 'edit' || edit.op === 'delete') {
    const at = edit.line - 1;
    if (!Number.isInteger(edit.line) || !lines[at]) return refuse(`piece ${edit.piece} has no line ${edit.line}`);
    if (edit.op === 'delete') lines.splice(at, 1);
    else lines[at] = { ...lines[at], text: cleanLineText(edit.text), heard: 'yes', edited: true };
  } else {
    const text = cleanLineText(edit.text);
    if (!Number.isInteger(edit.after) || edit.after < 0 || edit.after > lines.length) return refuse(`piece ${edit.piece} has ${lines.length} lines: a line cannot go after ${edit.after}`);
    if ((edit.start === undefined) !== (edit.end === undefined)) return refuse('start and end come together');
    let start: number;
    let end: number;
    if (edit.start !== undefined && edit.end !== undefined) {
      if (edit.start < piece.start - 1e-9 || edit.end > piece.end + 1e-9 || edit.end <= edit.start) return refuse(`the times of the line must be inside the piece (${round(piece.start)} s to ${round(piece.end)} s), the end after the start`);
      start = edit.start;
      end = edit.end;
    } else {
      start = edit.after === 0 ? piece.start : lines[edit.after - 1].end;
      end = edit.after === lines.length ? piece.end : lines[edit.after].start;
      if (end - start < MIN_LINE_GAP - 1e-9) return refuse(`there is no room for a line after line ${edit.after}: give its start and its end`);
    }
    lines.splice(edit.after, 0, { text, start: round(start), end: round(end), heard: 'yes', edited: true });
  }

  const next: ChopPiece = { ...piece, lines, doubtful: lines.some((l: ChopLine) => l.heard !== undefined && l.heard !== 'yes') };
  return { ...chop, pieces: chop.pieces.map((p, k) => (k === i ? next : p)), linesEdited: true };
}
