import { describe, expect, it } from 'vitest';

import type { Script, VerseNote } from './model';
import { contrastText, itemNotesUnder, moveVerseTo, notesAbout, percent, pieceNotes } from './verse-notes';

const script = (extra: Partial<Script> = {}): Script => ({
  version: 1,
  pieces: [{ id: 'p1', start: 0, end: 10, part: 'blank' }, { id: 'p2', start: 10, end: 20, part: 'blank' }],
  video: [{ id: 'v1', clip: 'a.mp4', start: 0, end: 12 }, { id: 'v2', clip: 'a.mp4', start: 12, end: 20 }],
  ...extra,
});
const NOTES: VerseNote[] = [
  { piece: 'p1', part: 'sunburst', band: 'bottom', share: 0.62, free: 'top' },
  { piece: 'gone', part: 'x', band: 'top', share: 0.3, free: 'bottom' },
  { item: 'v1', band: 'bottom', contrast: 2.14 },
  { item: 'removed', band: 'top', contrast: 1.5 },
];

describe('the notes the document still has', () => {
  it('drops a note about a piece or an item that is not in the document', () => {
    const { pieces, items } = notesAbout(NOTES, script());
    expect(pieces.map((n) => n.piece)).toEqual(['p1']);
    expect(items.map((n) => n.item)).toEqual(['v1']);
    expect(notesAbout(undefined, script())).toEqual({ pieces: [], items: [] });
  });

  it('gives the notes about one piece, and about the items that play under it', () => {
    expect(pieceNotes(NOTES, script(), 'p1')).toHaveLength(1);
    expect(pieceNotes(NOTES, script(), 'p2')).toEqual([]);
    expect(itemNotesUnder(NOTES, script(), 0).map((n) => n.item)).toEqual(['v1']);
    // v1 runs to 12 s, so it plays under the second piece too; v2 has no note
    expect(itemNotesUnder(NOTES, script(), 1).map((n) => n.item)).toEqual(['v1']);
    expect(itemNotesUnder(NOTES, script(), 9)).toEqual([]);
  });
});

describe('moving the verse', () => {
  it('sets the position of the piece\'s own design and leaves everything else of it', () => {
    const base = script({ pieces: [{ id: 'p1', start: 0, end: 10, part: 'blank', design: { accent: '#00ff00', verse_layout: { scale: 1.2, align: 'left' } } }] });
    const moved = moveVerseTo(base, 0, 'top');
    expect(moved.pieces[0].design).toEqual({ accent: '#00ff00', verse_layout: { scale: 1.2, align: 'left', position: 'top' } });
  });

  it('makes a design for a piece that had none, and does nothing when the verse is already there or the piece is not', () => {
    const base = script();
    expect(moveVerseTo(base, 0, 'center').pieces[0].design).toEqual({ verse_layout: { position: 'center' } });
    const there = moveVerseTo(base, 0, 'top');
    expect(moveVerseTo(there, 0, 'top')).toBe(there);
    expect(moveVerseTo(base, 7, 'top')).toBe(base);
  });
});

describe('the numbers in the words', () => {
  it('rounds a share to a whole percentage and a contrast to one decimal', () => {
    expect([percent(0.62), percent(0.6249), percent(1)]).toEqual([62, 62, 100]);
    expect([contrastText(2.14), contrastText(3), contrastText(2.96)]).toEqual(['2.1', '3', '3']);
  });
});
