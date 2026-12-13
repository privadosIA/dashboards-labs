import { applyLineEdit } from '../port/chop-lines';
import type { Chop, ChopLine, ChopLineEdit } from '../port/model';
import { lineStepOf, retimeStepOf } from './line-history';

const chop = (): Chop => ({
  folder: 'out/chop/x_v1',
  seconds: 30,
  fps: 25,
  size: '1280x720',
  notes: [],
  silence: null,
  pieces: [
    {
      n: 1,
      start: 0,
      end: 10,
      seconds: 10,
      frames: 250,
      outro: false,
      doubtful: true,
      lines: [
        { text: 'First line', start: 1, end: 3, heard: 'yes' },
        { text: 'Second line', start: 4, end: 4.5, heard: 'squeezed' },
        { text: 'Third line', start: 6, end: 9, heard: 'yes' },
      ],
    },
  ],
});

const withLine = (line: ChopLine): Chop => {
  const c = chop();
  return { ...c, pieces: [{ ...c.pieces[0], lines: [...c.pieces[0].lines, line] }] };
};
const shape = (c: Chop) => c.pieces[0].lines.map((l) => ({ text: l.text, start: l.start, end: l.end }));
const run = (c: Chop, edits: readonly ChopLineEdit[]): Chop => edits.reduce((now, e) => applyLineEdit(now, e), c);

describe('the history of the lines', () => {
  it.each<[string, ChopLineEdit]>([
    ['correcting a text', { op: 'edit', piece: 1, line: 2, text: 'What was sung' }],
    ['deleting a line', { op: 'delete', piece: 1, line: 2 }],
    ['adding a line with its times', { op: 'add', piece: 1, after: 1, text: 'New line', start: 3.2, end: 3.9 }],
    ['adding a line between its neighbours', { op: 'add', piece: 1, after: 2, text: 'In the gap' }],
    ['adding a line first', { op: 'add', piece: 1, after: 0, text: 'Before all', start: 0.2, end: 0.8 }],
  ])('takes back %s and does it again', (_, edit) => {
    const before = chop();
    const after = applyLineEdit(before, edit);
    const step = lineStepOf(edit, before, after)!;
    expect(step).not.toBeNull();
    expect(shape(run(after, step.undo))).toEqual(shape(before));
    expect(shape(run(run(after, step.undo), step.redo))).toEqual(shape(after));
  });

  it('takes back giving a line other times, and does it again', () => {
    const before = chop();
    const add: ChopLineEdit = { op: 'add', piece: 1, after: 2, text: 'Second line', start: 4.5, end: 5.8 };
    const after = run(before, [add, { op: 'delete', piece: 1, line: 2 }]);
    expect(shape(after)[1]).toEqual({ text: 'Second line', start: 4.5, end: 5.8 });
    const step = retimeStepOf(1, 2, before, after)!;
    expect(step.kind).toBe('retime');
    expect(shape(run(after, step.undo))).toEqual(shape(before));
    expect(shape(run(run(after, step.undo), step.redo))).toEqual(shape(after));
  });

  it('puts a line back inside its piece when its times reach outside it (a line sung across a cut)', () => {
    const before = withLine({ text: 'Across the cut', start: 8, end: 14, heard: 'yes' });
    const edit: ChopLineEdit = { op: 'delete', piece: 1, line: 4 };
    const step = lineStepOf(edit, before, applyLineEdit(before, edit))!;
    expect(step.undo).toEqual([{ op: 'add', piece: 1, after: 3, text: 'Across the cut', start: 8, end: 10 }]);
    expect(() => run(applyLineEdit(before, edit), step.undo)).not.toThrow();
  });

  it('leaves the times out when nothing of the line is inside the piece, so the server uses the gap', () => {
    const before = withLine({ text: 'Outside', start: 11, end: 14, heard: 'yes' });
    const edit: ChopLineEdit = { op: 'delete', piece: 1, line: 4 };
    const step = lineStepOf(edit, before, applyLineEdit(before, edit))!;
    expect(step.undo).toEqual([{ op: 'add', piece: 1, after: 3, text: 'Outside' }]);
  });

  it('keeps the text of the line for the label, as it was before a correction', () => {
    const before = chop();
    const edit: ChopLineEdit = { op: 'edit', piece: 1, line: 2, text: 'Other' };
    expect(lineStepOf(edit, before, applyLineEdit(before, edit))?.text).toBe('Second line');
  });

  it('has no step for a line that is not there', () => {
    const before = chop();
    expect(lineStepOf({ op: 'delete', piece: 1, line: 9 }, before, before)).toBeNull();
    expect(retimeStepOf(2, 1, before, before)).toBeNull();
  });
});
