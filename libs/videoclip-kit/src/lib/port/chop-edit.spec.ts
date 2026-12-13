import { applyChopEdit } from './chop-edit';
import type { Chop, ChopPiece } from './model';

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
const chop = (): Chop => ({ folder: 'f', seconds: 24, fps: 25, size: '1280x720', notes: [], silence: null, pieces: [piece(1, 0, 6), piece(2, 6, 12), piece(3, 12, 18), piece(4, 18, 24)] });
const spans = (c: Chop) => c.pieces.map((p) => [p.n, p.start, p.end]);

describe('applyChopEdit', () => {
  it('moves the cut that starts a piece, snapping to the start of a line within half a second, and marks it as made by hand', () => {
    const c = applyChopEdit(chop(), { op: 'move', piece: 2, at: 6.3 });
    expect(spans(c)).toEqual([[1, 0, 6], [2, 6, 12], [3, 12, 18], [4, 18, 24]]);
    expect(c.edited).toBe(true);
    expect(c.pieces[1]).toMatchObject({ cut: 'hand', snapped: true });
    const free = applyChopEdit(chop(), { op: 'move', piece: 2, at: 7.3 });
    expect(spans(free)[0]).toEqual([1, 0, 7.32]);
    expect(free.pieces[1]).toMatchObject({ start: 7.32, snapped: false, cut: 'hand' });
    expect(free.pieces[0].end).toBe(free.pieces[1].start);
  });

  it('puts the cut where it is asked, on a frame, when it is told not to snap', () => {
    const c = applyChopEdit(chop(), { op: 'move', piece: 2, at: 6.2, noSnap: true });
    expect(c.pieces[1]).toMatchObject({ start: 6.2, snapped: false });
  });

  it('splits a piece in two, numbers them again from 1 and gives each line to the piece it starts in', () => {
    const c = applyChopEdit(chop(), { op: 'split', piece: 2, at: 9, noSnap: true });
    expect(spans(c)).toEqual([[1, 0, 6], [2, 6, 9], [3, 9, 12], [4, 12, 18], [5, 18, 24]]);
    expect(c.pieces[2]).toMatchObject({ cut: 'hand' });
    expect(c.pieces[1].frames).toBe(75);
  });

  it('joins a piece with the next one and deletes a cut, the same thing seen from the other piece', () => {
    expect(spans(applyChopEdit(chop(), { op: 'join', piece: 2 }))).toEqual([[1, 0, 6], [2, 6, 18], [3, 18, 24]]);
    expect(spans(applyChopEdit(chop(), { op: 'delete_cut', piece: 3 }))).toEqual([[1, 0, 6], [2, 6, 18], [3, 18, 24]]);
    expect(applyChopEdit(chop(), { op: 'join', piece: 2 }).pieces[1].lines.length).toBe(2);
  });

  it('refuses what cannot be done with the words of the server and changes nothing', () => {
    const c = chop();
    const refusals: [Parameters<typeof applyChopEdit>[1], RegExp][] = [
      [{ op: 'move', piece: 1, at: 1 }, /first cut cannot be moved/],
      [{ op: 'delete_cut', piece: 1 }, /first cut cannot be deleted/],
      [{ op: 'join', piece: 4 }, /last piece cannot be joined/],
      [{ op: 'move', piece: 3, at: 5 }, /must stay between/],
      [{ op: 'move', piece: 3, at: 18 }, /must stay between/],
      [{ op: 'split', piece: 2, at: 20 }, /must be inside it/],
      [{ op: 'split', piece: 2, at: 6 }, /must be inside it/],
      [{ op: 'join', piece: 9 }, /no piece 9/],
    ];
    for (const [edit, words] of refusals) expect(() => applyChopEdit(c, edit)).toThrowError(words);
    expect(spans(c)).toEqual([[1, 0, 6], [2, 6, 12], [3, 12, 18], [4, 18, 24]]);
  });

  it('marks a piece as doubtful again from its lines, and leaves the outro alone', () => {
    const c = chop();
    c.pieces = [piece(1, 0, 6), piece(2, 6, 12, { lines: [{ text: 'x', start: 6, end: 10, heard: 'missing' }], doubtful: true }), piece(3, 12, 24, { outro: true, lines: [] })];
    expect(applyChopEdit(c, { op: 'split', piece: 2, at: 8, noSnap: true }).pieces.map((p) => p.doubtful)).toEqual([false, true, false, false]);
    expect(() => applyChopEdit(c, { op: 'split', piece: 3, at: 16 })).toThrowError(/outro/);
    expect(() => applyChopEdit(c, { op: 'join', piece: 2 })).toThrowError(/outro/);
  });
});
