import { TestBed } from '@angular/core/testing';
import type { Catalog, Reference, SongMap, SongMapWord, WordsSource } from '@lab/animation-core';

import { MOTION_EDIT_OPTIONS } from '../../../core/options';
import { SongWords } from './song-words';

const w = (i: number, extra: Partial<SongMapWord> = {}): SongMapWord => ({ text: `w${i}`, start: i, end: i + 0.5, line: 0, ...extra });
const map = (source: WordsSource | undefined, words: SongMapWord[], estimated = false): SongMap => ({
  duration: 200,
  bpm: 100,
  beats: [],
  beatBase: 0,
  gridAnchored: true,
  sections: [],
  words,
  wordsEstimated: estimated,
  ...(source ? { wordsSource: source } : {}),
  loudnessHop: 0.5,
  loudness: [],
});
const HEARD = [w(0, { heard: true, confidence: 0.9, snapped: 'attack' }), w(1, { heard: true, confidence: 0.8, snapped: 'attack' }), w(2, { heard: true, confidence: 0.7, snapped: 'beat' }), w(3, { heard: false, confidence: 0 })];
const catalog = (features: string[]): Catalog => ({ features }) as unknown as Catalog;
const ref = (extra: Partial<Reference> = {}): Reference => ({ id: 'ref-1', title: 'Neon type', notes: '', tags: [], state: 'ready', source: 'https://www.youtube.com/watch?v=abc', createdAt: 1, ...extra });

function create(inputs: Record<string, unknown>, lang: 'en' | 'es' = 'en') {
  TestBed.configureTestingModule({ providers: [{ provide: MOTION_EDIT_OPTIONS, useValue: { lang } }] });
  const fixture = TestBed.createComponent(SongWords);
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const q = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  const heard: unknown[] = [];
  const undone: number[] = [];
  fixture.componentInstance.hear.subscribe((c) => heard.push(c));
  fixture.componentInstance.undo.subscribe(() => undone.push(1));
  return { fixture, el, q, heard, undone };
}

describe('SongWords, where the times of the words come from', () => {

  it.each([
    ['estimated', 'Estimated: spread over the sections'],
    ['heard', 'Heard on the mix'],
    ['heard-voice', 'Heard on the separated voice'],
    ['edited', 'Moved by hand'],
  ] as const)('says %s in words', (source, text) => {
    const { q } = create({ songMap: map(source, HEARD), catalog: catalog(['word-timing']) });
    expect(q('words-source')!.textContent).toBe(text);
  });

  it('counts the words heard and the ones on an attack when the map says them', () => {
    const { q } = create({ songMap: map('heard-voice', HEARD), catalog: catalog(['word-timing']) });
    expect(q('words-counts')!.textContent).toBe('3 of 4 heard · 2 on the attack');
  });

  it('is in Spanish with the editor in Spanish', () => {
    const { q } = create({ songMap: map('heard-voice', HEARD), catalog: catalog(['word-timing']) }, 'es');
    expect(q('words-source')!.textContent).toBe('Oídas sobre la voz separada');
    expect(q('words-counts')!.textContent).toBe('3 de 4 oídas · 2 sobre el ataque');
  });

  it('is as it was on an older server: only whether the times are estimated, no counts, and Hear again only while they are', () => {
    const estimated = create({ songMap: map(undefined, [w(0), w(1)], true), catalog: catalog([]) });
    expect(estimated.q('words-source')!.textContent).toBe('Estimated: spread over the sections');
    expect(estimated.q('words-counts')).toBeNull();
    expect(estimated.q('hear-again')).not.toBeNull();
    TestBed.resetTestingModule();
    const heard = create({ songMap: map(undefined, [w(0), w(1)], false), catalog: catalog([]) });
    expect(heard.q('words-source')!.textContent).toBe('Where the times come from is not known');
    expect(heard.q('hear-again')).toBeNull();
  });
});

describe('SongWords, hearing again and undoing', () => {
  beforeAll(() => {
    const proto = HTMLDialogElement.prototype as { showModal?: () => void; close?: () => void };
    proto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    proto.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
  });

  const open = (ctx: ReturnType<typeof create>) => {
    ctx.q('hear-again')!.click();
    ctx.fixture.detectChanges();
  };

  it('opens the dialog with the choice of the voice and sends it when the server times the words', () => {
    const ctx = create({ songMap: map('heard', HEARD), catalog: catalog(['word-timing']) });
    open(ctx);
    expect((ctx.q('hear-dialog') as HTMLDialogElement).open).toBe(true);
    expect(ctx.q('hear-separate')).not.toBeNull();
    expect((ctx.q('hear-auto') as HTMLInputElement).checked).toBe(true);
    (ctx.q('hear-no') as HTMLInputElement).click();
    ctx.fixture.detectChanges();
    ctx.q('hear-confirm')!.click();
    expect(ctx.heard).toEqual([{ separate: false }]);
    ctx.fixture.detectChanges();
    expect((ctx.q('hear-dialog') as HTMLDialogElement).open).toBe(false);
  });

  it('sends auto and yes as the port takes them', () => {
    const auto = create({ songMap: map('heard', HEARD), catalog: catalog(['word-timing']) });
    open(auto);
    auto.q('hear-confirm')!.click();
    expect(auto.heard).toEqual([{ separate: 'auto' }]);
    TestBed.resetTestingModule();
    const yes = create({ songMap: map('heard', HEARD), catalog: catalog(['word-timing']) });
    open(yes);
    (yes.q('hear-yes') as HTMLInputElement).click();
    yes.q('hear-confirm')!.click();
    expect(yes.heard).toEqual([{ separate: true }]);
  });

  it('has no choice of the voice and sends nothing about it on a server that does not time the words', () => {
    const ctx = create({ songMap: map(undefined, [w(0)], true), catalog: catalog([]) });
    open(ctx);
    expect(ctx.q('hear-separate')).toBeNull();
    ctx.q('hear-confirm')!.click();
    expect(ctx.heard).toEqual([{}]);
  });

  it('starts from auto each time it opens, says what happens to the script and how long it may take', () => {
    const ctx = create({ songMap: map('heard', HEARD), catalog: catalog(['word-timing']), scriptEdited: false });
    open(ctx);
    (ctx.q('hear-no') as HTMLInputElement).click();
    ctx.q('hear-cancel')!.click();
    ctx.fixture.detectChanges();
    expect(ctx.heard).toEqual([]);
    open(ctx);
    expect((ctx.q('hear-auto') as HTMLInputElement).checked).toBe(true);
    expect(ctx.q('hear-script')!.textContent).toContain('rebuilt with the new times');
    expect(ctx.q('hear-time')!.textContent).toBe('It takes about 2 min on the mix and about 4 min with the voice separated.');
    ctx.fixture.componentRef.setInput('scriptEdited', true);
    ctx.fixture.detectChanges();
    expect(ctx.q('hear-script')!.textContent).toContain('it is kept');
  });

  it('is disabled and says it is hearing while it runs, or while the piece is locked', () => {
    const ctx = create({ songMap: map('heard', HEARD), catalog: catalog(['word-timing']), hearing: true });
    expect(ctx.q('hear-again')!.hasAttribute('disabled')).toBe(true);
    expect(ctx.q('hear-again')!.textContent).toContain('Hearing the words');
    TestBed.resetTestingModule();
    const locked = create({ songMap: map('heard', HEARD), catalog: catalog(['word-timing']), locked: true });
    expect(locked.q('hear-again')!.hasAttribute('disabled')).toBe(true);
  });

  it('offers Undo last move only when a move can be undone and the server times the words', () => {
    const none = create({ songMap: map('heard', HEARD), catalog: catalog(['word-timing']) });
    expect(none.q('undo-word')).toBeNull();
    TestBed.resetTestingModule();
    const some = create({ songMap: map('edited', HEARD), catalog: catalog(['word-timing']), undoable: true });
    some.q('undo-word')!.click();
    expect(some.undone).toEqual([1]);
    TestBed.resetTestingModule();
    const older = create({ songMap: map(undefined, HEARD), catalog: catalog([]), undoable: true });
    expect(older.q('undo-word')).toBeNull();
  });
});

describe('SongWords, the reference of the piece', () => {
  const base = { songMap: map('heard', HEARD), catalog: catalog(['word-timing', 'reference-breakdown']) };

  it('shows its title, its rhythm paragraph and a link, and says it is set when the piece is made or proposed', () => {
    const { q } = create({ ...base, referenceId: 'ref-1', reference: ref({ analysis: { rhythmText: 'Cuts: 8.1, 3.7, 8.1/min by thirds.' } as Reference['analysis'] }) });
    expect(q('reference-title')!.textContent).toBe('Neon type');
    expect(q('reference-sheet')!.textContent).toContain('Cuts: 8.1, 3.7, 8.1/min by thirds.');
    expect(q('reference-sheet')!.querySelector('blockquote')!.getAttribute('lang')).toBe('en');
    const link = q('reference-link') as HTMLAnchorElement;
    expect(link.href).toBe('https://www.youtube.com/watch?v=abc');
    expect(link.rel).toContain('noopener');
    expect(q('song-reference')!.textContent).toContain('It is set when a piece is made or proposed.');
    expect(q('song-reference')!.querySelector('select, input, [role="combobox"]')).toBeNull();
  });

  it('says there is no sheet yet for a reference analysed before shots existed', () => {
    const { q } = create({ ...base, referenceId: 'ref-1', reference: ref({ analysis: { duration: 90 } as Reference['analysis'] }) });
    expect(q('reference-title')!.textContent).toBe('Neon type');
    expect(q('reference-sheet')).toBeNull();
    expect(q('reference-no-sheet')!.textContent).toContain('no rhythm sheet yet');
  });

  it('says the reference is gone, is being read, or that there is none', () => {
    expect(create({ ...base, referenceId: 'ref-1', reference: null, referenceState: 'missing' }).q('reference-missing')!.textContent).toContain('no longer exists');
    TestBed.resetTestingModule();
    expect(create({ ...base, referenceId: 'ref-1', reference: null, referenceState: 'loading' }).q('song-reference')!.textContent).toContain('Reading the reference');
    TestBed.resetTestingModule();
    expect(create({ ...base }).q('reference-none')!.textContent).toBe('No reference');
  });

  it('is absent on a server that does not break references down', () => {
    const { q } = create({ songMap: map('heard', HEARD), catalog: catalog(['word-timing']), referenceId: 'ref-1', reference: ref() });
    expect(q('song-reference')).toBeNull();
  });
});
