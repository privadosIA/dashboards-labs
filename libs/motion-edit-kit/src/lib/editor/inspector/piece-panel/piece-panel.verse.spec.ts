import { TestBed } from '@angular/core/testing';
import type { Catalog, PieceDetail, ScriptPiece, VerseNote } from '@lab/animation-core';
import { provideLabForms } from '@lab/forms-kit';
import type { Doc } from '@lab/motion-editor';
import { provideMotionParts } from '@lab/motion-parts';
import { ANIMATION, InMemoryAnimation, MUSIC_MOTION_OPTIONS } from '@lab/music-motion';
import { firstValueFrom } from 'rxjs';

import { MOTION_EDIT_OPTIONS } from '../../../core/options';
import { stubStorage } from '../../../../testing/memory-storage';
import type { EditRequest } from '../edit';
import { Inspector } from '../inspector';


async function setup(options: { features?: string[]; edit?: (p: PieceDetail) => PieceDetail; lang?: 'es' | 'en'; adult?: 'kept' | 'not-kept' } = {}) {
  TestBed.resetTestingModule();
  const lang = options.lang ?? 'en';
  stubStorage({ 'dashboard-full.lang': lang });
  const port = new InMemoryAnimation({ stepMs: 100, pollMs: 10, clipMs: 20, ...(options.features ? { features: options.features } : {}), ...(options.adult ? { adult: options.adult } : {}) });
  await firstValueFrom(port.loadSample());
  const piece = (options.edit ?? ((p) => p))(await firstValueFrom(port.piece('sample-piece')));
  const catalog: Catalog = await firstValueFrom(port.catalog());
  TestBed.configureTestingModule({ providers: [{ provide: ANIMATION, useValue: port }, { provide: MOTION_EDIT_OPTIONS, useValue: { lang } }, { provide: MUSIC_MOTION_OPTIONS, useValue: { lang, client: 'dashboard-full' } }, provideLabForms({ lang }), provideMotionParts({ lang })] });
  const fixture = TestBed.createComponent(Inspector);
  const doc: Doc = { design: piece.design.design, script: piece.script };
  fixture.componentRef.setInput('doc', doc);
  fixture.componentRef.setInput('piece', piece);
  fixture.componentRef.setInput('catalog', catalog);
  fixture.componentRef.setInput('selection', { piece: 'p1' });
  fixture.componentRef.setInput('locked', false);
  fixture.componentRef.setInput('playhead', 1.5);
  const requests: EditRequest[] = [];
  fixture.componentInstance.edit.subscribe((r) => requests.push(r));
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  await settle();
  const el = fixture.nativeElement as HTMLElement;
  const after = (): Doc => requests.reduce((d, r) => r.fn(d), doc);
  return { fixture, el, port, piece, catalog, requests, after, doc, settle };
}


const first = (d: Doc): ScriptPiece => d.script.pieces[0];
/** The first piece on `part`, with the verse the sample already has. */
const withPart = (part: string, video = false) => (d: PieceDetail): PieceDetail => ({
  ...d,
  script: { ...d.script, pieces: d.script.pieces.map((p, i) => (i === 0 ? { ...p, part, params: {} } : p)), ...(video ? { video: [{ id: 'v1', clip: 'a.mp4', start: d.script.pieces[0].start, end: d.script.pieces[0].end }] } : {}) },
});
const NOTES = (id: string): VerseNote[] => [{ piece: id, part: 'toggle', band: 'bottom', share: 0.7, free: 'top' }, { item: 'v1', band: 'bottom', contrast: 2.14 }];

describe('The advice about the verse in the piece panel', () => {
  it('shows the note about the chosen piece with the button, and moving the verse is one request that keeps the rest of the design', async () => {
    const { el, fixture, settle, requests, after, piece, doc } = await setup({ edit: withPart('toggle') });
    fixture.componentRef.setInput('verseNotes', NOTES(doc.script.pieces[0].id));
    await settle();
    expect(el.querySelector('[data-testid="verse-note-words"]')!.textContent).toContain('“toggle” fills by 70%');
    (el.querySelector('[data-testid="verse-note-move"]') as HTMLButtonElement).click();
    expect(requests).toHaveLength(1);
    expect(requests[0].label).toBe(`verse-move-${first(after()).id}`);
    expect(first(after()).design).toEqual({ verse_layout: { position: 'top' } });
    expect(piece.script.pieces[0].design).toBeUndefined();
  });

  it('shows the bars of the chosen part, and none for a part with no bands', async () => {
    const withBands = await setup({ edit: withPart('toggle') });
    expect([...withBands.el.querySelectorAll('[data-testid="part-band-fill"]')].map((e) => (e as HTMLElement).style.width)).toEqual(['5%', '10%', '70%']);
    const none = await setup({ edit: withPart('wire-sphere') });
    expect(none.el.querySelector('[data-testid="part-bands"]')).toBeNull();
  });

  it('says in the Video block that the clip leaves the accent hard to read, as advice', async () => {
    const { el, fixture, settle, doc } = await setup({ edit: withPart('toggle', true) });
    fixture.componentRef.setInput('verseNotes', NOTES(doc.script.pieces[0].id));
    await settle();
    const words = el.querySelector('[data-testid="video-advice"]')!;
    expect(words.textContent).toContain('2.1:1');
    expect(words.textContent).toContain('under 3:1');
    expect(words.getAttribute('role')).toBe('note');
  });

  it('is not shown for a note about a piece the document does not have, and not at all without the feature', async () => {
    const stale = await setup({ edit: withPart('toggle') });
    stale.fixture.componentRef.setInput('verseNotes', NOTES('gone'));
    await stale.settle();
    expect(stale.el.querySelector('[data-testid="verse-notes"]')).toBeNull();
    const older = await setup({ edit: withPart('toggle'), features: ['animate', 'layers'] });
    older.fixture.componentRef.setInput('verseNotes', NOTES(older.doc.script.pieces[0].id));
    await older.settle();
    expect(older.el.querySelector('[data-testid="verse-notes"]')).toBeNull();
    expect(older.el.querySelector('[data-testid="part-bands"]')).toBeNull();
  });

  it('says the note is of the saved script while the document has changes that are not saved', async () => {
    const { el, fixture, settle, doc } = await setup({ edit: withPart('toggle') });
    fixture.componentRef.setInput('verseNotes', NOTES(doc.script.pieces[0].id));
    fixture.componentRef.setInput('dirty', true);
    await settle();
    expect(el.querySelector('[data-testid="verse-notes-saved"]')).not.toBeNull();
  });
});
