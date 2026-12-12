import type { Piece } from '@lab/animation-core';

import { pieceMatcher, pieceStateChips } from './list-filter';

const piece = (title: string, state: Piece['state']) => ({ id: title, title, state }) as Piece;
const labels = { draft: 'Draft', queued: 'Queued', running: 'Drawing', done: 'Done', failed: 'Failed' };

describe('list filters', () => {
  const list = [piece('Neon Drive', 'done'), piece('Paper Boats', 'draft'), piece('Sample Beat', 'done')];

  it('draws a chip for all and one for each state in use, with how many', () => {
    expect(pieceStateChips(list, labels, 'All').map((c) => `${c.value}:${c.count}`)).toEqual(['all:3', 'draft:1', 'done:2']);
  });

  it('leaves the list alone with nothing chosen and typed', () => {
    expect(pieceMatcher('all', '  ')).toBeNull();
  });

  it('narrows by state and by title, ignoring case', () => {
    expect(list.filter(pieceMatcher('done', '')!).map((p) => p.title)).toEqual(['Neon Drive', 'Sample Beat']);
    expect(list.filter(pieceMatcher('all', 'BOATS')!).map((p) => p.title)).toEqual(['Paper Boats']);
    expect(list.filter(pieceMatcher('draft', 'neon')!)).toEqual([]);
  });
});
