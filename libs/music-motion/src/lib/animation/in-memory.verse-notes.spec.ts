import { type Script, type PieceDetail } from '@lab/animation-core';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { InMemoryAnimation } from './in-memory.adapter';

const read = <T>(o: import('rxjs').Observable<T>) => firstValueFrom(o);

async function open(features?: string[]) {
  const port = new InMemoryAnimation({ stepMs: 100, pollMs: 10, ...(features ? { features } : {}) });
  await read(port.loadSample());
  const piece = await read(port.piece('sample-piece'));
  return { port, piece };
}

/** The sample's script with its first piece on `part` (with a line to read) and the second on `blank`. */
const withPart = (piece: PieceDetail, part: string, design?: Script['pieces'][number]['design']): Script => ({
  ...piece.script,
  pieces: piece.script.pieces.map((p, i) => (i === 0 ? { ...p, part, params: {}, with: [], lines: [{ line: 0, text: 'a line', start: 0, end: 3 }], ...(design ? { design } : {}) } : { ...p, part: 'blank', params: {}, with: [], lines: [] })),
});

describe('InMemoryAnimation: advice about where the verse is read', () => {
  it('lists the feature and the bands of the parts it measured, and none for the others', async () => {
    const { port } = await open();
    const catalog = await read(port.catalog());
    expect(catalog.features).toContain('verse-legibility');
    expect(catalog.parts.find((p) => p.name === 'toggle')?.bands).toEqual({ top: 0.05, center: 0.1, bottom: 0.7 });
    expect(catalog.parts.find((p) => p.name === 'wire-sphere')).not.toHaveProperty('bands');
  });

  it('says a verse on a band its part paints, with the clear band to move to', async () => {
    const { port, piece } = await open();
    const saved = await read(port.saveScript('sample-piece', withPart(piece, 'toggle')));
    expect(saved.verseNotes).toEqual([{ piece: piece.script.pieces[0].id, part: 'toggle', band: 'bottom', share: 0.7, free: 'top' }]);
    expect((await read(port.piece('sample-piece'))).verseNotes).toEqual(saved.verseNotes);
  });

  it('has no note once the verse is moved to a clear band, or for a part that fills the frame, is unmeasured or draws nothing', async () => {
    const { port, piece } = await open();
    const moved = await read(port.saveScript('sample-piece', withPart(piece, 'toggle', { verse_layout: { position: 'top' } })));
    expect(moved.verseNotes).toEqual([]);
    expect((await read(port.saveScript('sample-piece', withPart(piece, 'wire-sphere')))).verseNotes).toEqual([]);
    expect((await read(port.saveScript('sample-piece', withPart(piece, 'blank')))).verseNotes).toEqual([]);
  });

  it('follows the design\'s own layout when the piece has none', async () => {
    const { port, piece } = await open();
    await read(port.saveDesign('sample-piece', { ...piece.design.design, verseLayout: { position: 'center' } }));
    const centred = await read(port.saveScript('sample-piece', withPart(piece, 'counter')));
    expect(centred.verseNotes?.[0]).toMatchObject({ part: 'counter', band: 'center', share: 0.65 });
  });

  it('sends no notes and no bands where the server does not list the feature', async () => {
    const { port, piece } = await open(['animate', 'layers']);
    expect((await read(port.catalog())).parts.some((p) => p.bands)).toBe(false);
    expect('verseNotes' in (await read(port.saveScript('sample-piece', withPart(piece, 'toggle'))))).toBe(false);
  });
});
