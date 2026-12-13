import { applyChopEdit } from '../port/chop-edit';
import type { Chop, ChopEdit, ChopPiece } from '../port/model';
import { textsFor } from '../core/texts';
import { entryOf, fingerprint, sentenceOf, whatOf, type HistoryStep } from './chop-history';

const piece = (n: number, start: number, end: number, over: Partial<ChopPiece> = {}): ChopPiece => ({
  n,
  start,
  end,
  seconds: end - start,
  frames: Math.round((end - start) * 25),
  outro: false,
  doubtful: false,
  lines: [{ text: `Line ${n}`, start, end: end - 0.4, heard: 'yes' }],
  ...over,
});
const chop = (fps = 25): Chop => ({ folder: 'f', seconds: 24, fps, size: '1280x720', notes: [], silence: null, pieces: [piece(1, 0, 6), piece(2, 6, 12), piece(3, 12, 18), piece(4, 18, 24)] });

/** An edit, the entry the history makes of it, and the chops around it. */
const edit = (before: Chop, e: ChopEdit) => {
  const after = applyChopEdit(before, e);
  return { before, after, entry: entryOf(e, before, after) };
};

describe('entryOf', () => {
  const edits: ChopEdit[] = [
    { op: 'move', piece: 2, at: 7.3, noSnap: true },
    { op: 'move', piece: 3, at: 13.4 },
    { op: 'split', piece: 2, at: 9, noSnap: true },
    { op: 'join', piece: 2 },
    { op: 'delete_cut', piece: 3 },
  ];

  for (const e of edits) {
    it(`undoes and redoes ${e.op} of piece ${e.piece} to the very same cuts`, () => {
      const { before, after, entry } = edit(chop(), e);
      expect(fingerprint(after)).not.toBe(fingerprint(before));
      expect(fingerprint(applyChopEdit(after, entry.undo))).toBe(fingerprint(before));
      expect(fingerprint(applyChopEdit(before, entry.redo))).toBe(fingerprint(after));
    });
  }

  it('makes the inverse of each operation with the operation the contract names, with no snapping where a time is given', () => {
    expect(edit(chop(), { op: 'move', piece: 2, at: 7.3, noSnap: true }).entry.undo).toEqual({ op: 'move', piece: 2, at: 6, noSnap: true });
    expect(edit(chop(), { op: 'split', piece: 2, at: 9, noSnap: true }).entry.undo).toEqual({ op: 'join', piece: 2 });
    expect(edit(chop(), { op: 'join', piece: 2 }).entry.undo).toEqual({ op: 'split', piece: 2, at: 12, noSnap: true });
    expect(edit(chop(), { op: 'delete_cut', piece: 3 }).entry.undo).toEqual({ op: 'split', piece: 2, at: 12, noSnap: true });
  });

  it('brings the exact time of a cut that snapped back, whatever it snapped to', () => {
    const { before, after, entry } = edit(chop(), { op: 'move', piece: 2, at: 6.3 });
    expect(after.pieces[1].snapped).toBe(true);
    expect(entry.undo).toMatchObject({ at: before.pieces[1].start });
    expect(applyChopEdit(after, entry.undo).pieces[1].start).toBe(before.pieces[1].start);
  });

  it('takes three edits back in order and does them again in order', () => {
    const c0 = chop();
    const a = edit(c0, { op: 'split', piece: 2, at: 9, noSnap: true });
    const b = edit(a.after, { op: 'join', piece: 4 });
    const c = edit(b.after, { op: 'move', piece: 2, at: 7.2, noSnap: true });
    const c3 = c.after;
    const u1 = applyChopEdit(c3, c.entry.undo);
    expect(fingerprint(u1)).toBe(fingerprint(b.after));
    const u2 = applyChopEdit(u1, b.entry.undo);
    expect(fingerprint(u2)).toBe(fingerprint(a.after));
    const u3 = applyChopEdit(u2, a.entry.undo);
    expect(fingerprint(u3)).toBe(fingerprint(c0));
    const r3 = applyChopEdit(applyChopEdit(applyChopEdit(u3, a.entry.redo), b.entry.redo), c.entry.redo);
    expect(fingerprint(r3)).toBe(fingerprint(c3));
  });

  it('puts a cut back on the same frame at 30 fps, where the manifest rounds the times to two decimals', () => {
    const c = { ...chop(30), pieces: [piece(1, 0, 5.67), piece(2, 5.67, 11.33), piece(3, 11.33, 17)] };
    const { before, after, entry } = edit(c, { op: 'join', piece: 1 });
    expect(entry.undo).toEqual({ op: 'split', piece: 1, at: 5.67, noSnap: true });
    expect(fingerprint(applyChopEdit(after, entry.undo))).toBe(fingerprint(before));
  });

  it('marks the piece that starts at a cut that came back as made by hand', () => {
    const { after, entry } = edit(chop(), { op: 'join', piece: 2 });
    const back = applyChopEdit(after, entry.undo);
    expect(back.pieces[2].cut).toBe('hand');
  });
});

describe('fingerprint', () => {
  it('is the same for the same cuts and null without a chop', () => {
    expect(fingerprint(chop())).toBe(fingerprint(chop()));
    expect(fingerprint(null)).toBeNull();
    expect(fingerprint(applyChopEdit(chop(), { op: 'join', piece: 1 }))).not.toBe(fingerprint(chop()));
  });
});

describe('the words of the history', () => {
  const t = textsFor('en').chop.adjust.history;
  const f = (n: number) => `${n} s`;
  const step = (kind: HistoryStep['kind'], op: HistoryStep['op'], piece: number): HistoryStep => ({ kind, op, piece, promptsBefore: 0 });

  it('says what each edit did and what the pieces are now', () => {
    const c = applyChopEdit(chop(), { op: 'join', piece: 2 });
    expect(sentenceOf(step('did', 'join', 2), c, t, f)).toBe('Joined pieces 2 and 3: piece 2 is now 6 s to 18 s.');
    expect(sentenceOf(step('did', 'delete_cut', 3), c, t, f)).toBe('Deleted the cut of piece 3: piece 2 is now 6 s to 18 s.');
    expect(sentenceOf(step('did', 'split', 2), c, t, f)).toBe('Split piece 2: it is now pieces 2 and 3.');
    expect(sentenceOf(step('did', 'move', 2), c, t, f)).toBe('Moved the start of piece 2 to 6 s.');
    expect(sentenceOf(step('redid', 'join', 2), c, t, f)).toBe('Joined pieces 2 and 3: piece 2 is now 6 s to 18 s.');
  });

  it('says what an undo did, and labels the buttons with what they will undo or do again', () => {
    const c = chop();
    expect(sentenceOf(step('undid', 'join', 2), c, t, f)).toBe('Undone: pieces 2 and 3 are apart again.');
    expect(sentenceOf(step('undid', 'split', 2), c, t, f)).toBe('Undone: piece 2 is whole again, 6 s to 12 s.');
    expect(sentenceOf(step('undid', 'move', 3), c, t, f)).toBe('Undone: the start of piece 3 is back at 12 s.');
    expect(sentenceOf(step('undid', 'delete_cut', 3), c, t, f)).toBe('Undone: the cut that started piece 3 is back.');
    expect(sentenceOf(step('did', 'join', 1), null, t, f)).toBeNull();
    expect(t.undo(whatOf(edit(chop(), { op: 'join', piece: 2 }).entry, t))).toBe('Undo: joined pieces 2 and 3');
    expect(t.redo(whatOf(edit(chop(), { op: 'delete_cut', piece: 3 }).entry, t))).toBe('Redo: deleted the cut of piece 3');
  });

  it('is said in Spanish too, with the plural of the prompts', () => {
    const es = textsFor('es').chop.adjust.history;
    expect(sentenceOf(step('did', 'join', 2), applyChopEdit(chop(), { op: 'join', piece: 2 }), es, f)).toBe('Unidas las piezas 2 y 3: la pieza 2 ahora va de 6 s a 18 s.');
    expect(es.undo(es.what.join(2))).toBe('Deshacer: unir las piezas 2 y 3');
    expect(es.dropped(1)).toContain('1 prompt de');
    expect(es.dropped(3)).toContain('3 prompts de');
    expect(t.dropped(1)).toContain('1 prompt of');
    expect(t.dropped(2)).toContain('2 prompts of');
  });
});
