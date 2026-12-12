import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Subject, firstValueFrom, of, throwError } from 'rxjs';
import { AnimationFailure, type PieceDetail, type Separate } from '@lab/animation-core';
import { provideLabForms } from '@lab/forms-kit';
import { provideMotionEditor } from '@lab/motion-editor';
import { provideMotionParts } from '@lab/motion-parts';
import { ANIMATION, InMemoryAnimation } from '@lab/music-motion';
import { provideServerConnection } from '@lab/server-connection';

import { stubStorage } from '../../testing/memory-storage';
import { AUDIO_FACTORY } from './audio';
import { MONACO } from './code/code-pane/code-pane';
import { EditorPage } from './editor.page';
import { WORD_NOTE_KEY } from './words/word-session';

class FakeAudio {
  currentTime = 0;
  paused = true;
  constructor(public src: string) {}
  play = () => ((this.paused = false), Promise.resolve());
  pause = () => void (this.paused = true);
  addEventListener = () => undefined;
  removeEventListener = () => undefined;
}

async function setup(options: { features?: string[]; storage?: Record<string, string> } = {}) {
  const storage = stubStorage({ 'dashboard-full.lang': 'en', ...(options.storage ?? {}) });
  const port = new InMemoryAnimation({ stepMs: 100, pollMs: 10, transcribeMs: 0, ...(options.features ? { features: options.features } : {}) });
  await firstValueFrom(port.loadSample());
  TestBed.configureTestingModule({
    providers: [
      { provide: MONACO, useValue: () => Promise.reject(new Error('no monaco in tests')) },
      provideRouter([]),
      provideHttpClient(),
      provideServerConnection({ lang: 'en' }),
      provideLabForms({ lang: 'en' }),
      provideMotionParts({ lang: 'en' }),
      provideMotionEditor({ lang: 'en' }),
      { provide: ANIMATION, useValue: port },
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'sample-piece' })), queryParamMap: of(convertToParamMap({})) } },
      { provide: AUDIO_FACTORY, useValue: (src: string) => new FakeAudio(src) },
    ],
  });
  const fixture = TestBed.createComponent(EditorPage);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const settle = async (check: () => void) => {
    await vi.waitFor(
      () => {
        fixture.detectChanges();
        check();
      },
      { timeout: 3000 },
    );
  };
  const page = fixture.componentInstance as unknown as {
    piece(): PieceDetail;
    store(): { apply(fn: (d: { design: unknown; script: { pieces: { id: string; start: number; end: number }[] } }) => unknown): void; dirty(): boolean; doc(): { script: unknown }; saved(): { script: unknown } };
    wordsEditable(): boolean;
    onWordMove(move: { index: number; start: number; end: number }): void;
    notice(): string;
    words: { pending(): unknown; hearing(): boolean };
  };
  await settle(() => expect(el.querySelector('lab-motion-timeline')).not.toBeNull());
  const q = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  /** A word in the middle of the map and a place for it between its neighbours. */
  const sample = () => {
    const words = page.piece().songMap.words;
    const index = Math.floor(words.length / 2);
    const w = words[index];
    const to = Math.round(((w.start + words[index + 1].start) / 2) * 100) / 100;
    return { index, from: { start: w.start, end: w.end }, to: { start: to, end: Math.round((to + (w.end - w.start)) * 100) / 100 } };
  };
  return { fixture, el, port, page, q, settle, sample, storage };
}

describe('EditorPage, word moves', () => {
  afterEach(() => vi.restoreAllMocks());

  it('is saved at once: moveWords is called with that one move, the lane shows the server map, and the unsaved guard does not fire', async () => {
    const { port, page, q, settle, sample } = await setup();
    const move = vi.spyOn(port, 'moveWords');
    const { index, to } = sample();
    expect(page.wordsEditable()).toBe(true);
    page.onWordMove({ index, ...to });
    await settle(() => expect(page.piece().songMap.wordsSource).toBe('edited'));
    expect(move).toHaveBeenCalledTimes(1);
    expect(move).toHaveBeenCalledWith('sample-piece', [{ index, start: to.start, end: to.end }]);
    expect(page.piece().songMap.words[index].start).toBe(to.start);
    expect(page.store().dirty()).toBe(false);
    expect(q('dirty')).toBeNull();
    expect(page.words.pending()).toBeNull();
  });

  it('draws the word as pending while the server has not answered, and takes no other move meanwhile', async () => {
    const { port, page, settle, sample, fixture } = await setup();
    const answer = new Subject<PieceDetail>();
    const move = vi.spyOn(port, 'moveWords').mockReturnValue(answer);
    const { index, to } = sample();
    page.onWordMove({ index, ...to });
    fixture.detectChanges();
    expect(page.words.pending()).toMatchObject({ index, start: to.start });
    expect(page.wordsEditable()).toBe(false);
    page.onWordMove({ index, ...to });
    expect(move).toHaveBeenCalledTimes(1);
    answer.next(page.piece());
    answer.complete();
    await settle(() => expect(page.words.pending()).toBeNull());
    expect(page.wordsEditable()).toBe(true);
  });

  it('puts the word back and shows the server\'s reason by the lane when it refuses', async () => {
    const { port, page, q, settle, sample } = await setup();
    vi.spyOn(port, 'moveWords').mockReturnValue(throwError(() => new AnimationFailure('refused', 'word 4 would start before the word that precedes it')));
    const before = page.piece().songMap;
    const { index, to } = sample();
    page.onWordMove({ index, ...to });
    await settle(() => expect(q('word-problem')?.textContent).toContain('word 4 would start before the word that precedes it'));
    expect(page.piece().songMap).toBe(before);
    expect(page.words.pending()).toBeNull();
    expect(page.piece().songMap.words[index].start).toBe(before.words[index].start);
  });

  it('replaces the local script with the server\'s when it has no unsaved change', async () => {
    const { port, page, settle, sample } = await setup();
    const { index, to } = sample();
    const original = page.piece();
    const rebuilt = { ...original, songMap: { ...original.songMap, wordsSource: 'edited' as const }, script: { ...original.script, pieces: original.script.pieces.map((p, i) => (i === 0 ? { ...p, end: p.end - 0.5 } : p)) } };
    vi.spyOn(port, 'moveWords').mockReturnValue(of(rebuilt));
    page.onWordMove({ index, ...to });
    await settle(() => expect(page.piece().songMap.wordsSource).toBe('edited'));
    expect(page.store().doc().script).toEqual(rebuilt.script);
    expect(page.store().dirty()).toBe(false);
  });

  it('keeps an unsaved local script when the server rebuilt its own, and says so', async () => {
    const { port, page, settle, sample } = await setup();
    const { index, to } = sample();
    const original = page.piece();
    page.store().apply((d) => ({ ...d, script: { ...d.script, pieces: d.script.pieces.map((p, i) => (i === 1 ? { ...p, end: p.end - 0.25 } : p)) } }));
    expect(page.store().dirty()).toBe(true);
    const local = page.store().doc().script;
    const rebuilt = { ...original, songMap: { ...original.songMap, wordsSource: 'edited' as const }, script: { ...original.script, pieces: original.script.pieces.map((p, i) => (i === 0 ? { ...p, end: p.end - 0.5 } : p)) } };
    vi.spyOn(port, 'moveWords').mockReturnValue(of(rebuilt));
    page.onWordMove({ index, ...to });
    await settle(() => expect(page.piece().songMap.wordsSource).toBe('edited'));
    expect(page.store().doc().script).toEqual(local);
    expect(page.store().saved().script).toEqual(rebuilt.script);
    expect(page.store().dirty()).toBe(true);
    expect(page.notice()).toMatch(/unsaved changes were kept/);
  });

  it('shows the server\'s notice when it kept an edited script', async () => {
    const { port, page, settle, sample } = await setup();
    const { index, to } = sample();
    vi.spyOn(port, 'moveWords').mockReturnValue(of({ ...page.piece(), scriptWarning: '3 pieces of your script may need adjusting' }));
    page.onWordMove({ index, ...to });
    await settle(() => expect(page.notice()).toBe('3 pieces of your script may need adjusting'));
  });

  it('undoes the last move of the session by sending the inverse move, and the button goes when there is nothing left', async () => {
    const { port, page, q, settle, sample } = await setup();
    const move = vi.spyOn(port, 'moveWords');
    const { index, from, to } = sample();
    expect(q('undo-word')).toBeNull();
    page.onWordMove({ index, ...to });
    await settle(() => expect(q('undo-word')).not.toBeNull());
    q('undo-word')!.click();
    await settle(() => expect(page.piece().songMap.words[index].start).toBe(from.start));
    expect(move).toHaveBeenLastCalledWith('sample-piece', [{ index, start: from.start, end: from.end }]);
    await settle(() => expect(q('undo-word')).toBeNull());
  });

  it('keeps the move in the list when the undo is refused, and says why', async () => {
    const { port, page, q, settle, sample } = await setup();
    const { index, to } = sample();
    page.onWordMove({ index, ...to });
    await settle(() => expect(q('undo-word')).not.toBeNull());
    vi.spyOn(port, 'moveWords').mockReturnValue(throwError(() => new AnimationFailure('busy', 'the piece is being drawn')));
    q('undo-word')!.click();
    await settle(() => expect(q('word-problem')?.textContent).toContain('It could not be undone: the piece is being drawn'));
    expect(q('undo-word')).not.toBeNull();
  });

  it('shows the note that moves are saved at once the first time only, kept in the browser', async () => {
    const { page, q, settle, sample, storage } = await setup();
    const { index, from, to } = sample();
    expect(q('word-note')).toBeNull();
    page.onWordMove({ index, ...to });
    await settle(() => expect(q('word-note')).not.toBeNull());
    expect(storage.getItem(WORD_NOTE_KEY)).not.toBeNull();
    q('word-note-dismiss')!.click();
    await settle(() => expect(q('word-note')).toBeNull());
    page.onWordMove({ index, ...from });
    await settle(() => expect(page.piece().songMap.words[index].start).toBe(from.start));
    expect(q('word-note')).toBeNull();
  });

  it('does not show the note again in a browser that has seen it, nor fail when the storage cannot be read', async () => {
    const seen = await setup({ storage: { [WORD_NOTE_KEY]: '1' } });
    const a = seen.sample();
    seen.page.onWordMove({ index: a.index, ...a.to });
    await seen.settle(() => expect(seen.page.piece().songMap.wordsSource).toBe('edited'));
    expect(seen.q('word-note')).toBeNull();
    TestBed.resetTestingModule();
    const broken = await setup();
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
    const b = broken.sample();
    broken.page.onWordMove({ index: b.index, ...b.to });
    await broken.settle(() => expect(broken.page.piece().songMap.wordsSource).toBe('edited'));
    expect(broken.q('word-note')).toBeNull();
  });

  it('is read-only on a server that does not time the words: the lane cannot move and Hear again has no choice of the voice', async () => {
    const { page, q, el, settle } = await setup({ features: ['animate'] });
    expect(page.wordsEditable()).toBe(false);
    expect(el.querySelector('[data-testid="word"] text.word[tabindex]')).toBeNull();
    expect(q('undo-word')).toBeNull();
    await settle(() => expect(q('song-words')).not.toBeNull());
    expect(q('song-reference')).toBeNull();
  });
});

describe('EditorPage, hearing the words again', () => {
  // The test environment has no modal dialog: it is open while it has the attribute.
  beforeAll(() => {
    const proto = HTMLDialogElement.prototype as { showModal?: () => void; close?: () => void };
    proto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    proto.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
  });
  afterEach(() => vi.restoreAllMocks());

  it('asks first, says what happens, calls transcribe with the voice choice and then shows where the times come from', async () => {
    const { port, page, q, settle } = await setup();
    const transcribe = vi.spyOn(port, 'transcribe');
    await settle(() => expect(q('words-source')?.textContent).toContain('Estimated'));
    q('hear-again')!.click();
    await settle(() => expect((q('hear-dialog') as HTMLDialogElement).open).toBe(true));
    expect(q('hear-script')!.textContent).toContain('rebuilt');
    expect(q('hear-time')!.textContent).toMatch(/min on the mix/);
    expect((q('hear-auto') as HTMLInputElement).checked).toBe(true);
    q('hear-yes')!.click();
    q('hear-confirm')!.click();
    await settle(() => expect(q('words-source')?.textContent).toContain('Heard on the separated voice'));
    expect(transcribe).toHaveBeenCalledWith('sample-piece', { separate: true });
    expect(q('words-counts')!.textContent).toMatch(/\d+ of \d+ heard · \d+ on the attack/);
    expect(page.words.hearing()).toBe(false);
  });

  it('keeps the lane read-only while it runs, and sends the call without a choice when the person leaves it on auto', async () => {
    const { port, page, q, settle, fixture } = await setup();
    const answer = new Subject<PieceDetail>();
    const transcribe = vi.spyOn(port, 'transcribe').mockReturnValue(answer);
    q('hear-again')!.click();
    await settle(() => expect((q('hear-dialog') as HTMLDialogElement).open).toBe(true));
    q('hear-confirm')!.click();
    fixture.detectChanges();
    expect(transcribe).toHaveBeenCalledWith('sample-piece', { separate: 'auto' as Separate });
    expect(page.words.hearing()).toBe(true);
    expect(page.wordsEditable()).toBe(false);
    expect(q('hear-again')!.hasAttribute('disabled')).toBe(true);
    expect(q('hear-again')!.textContent).toContain('Hearing the words');
    answer.next(page.piece());
    answer.complete();
    await settle(() => expect(page.words.hearing()).toBe(false));
    expect(page.wordsEditable()).toBe(true);
  });

  it('says the server\'s notice afterwards, and tells an edited script it is kept', async () => {
    const { port, page, q, settle } = await setup();
    vi.spyOn(port, 'transcribe').mockReturnValue(of({ ...page.piece(), notice: 'the voice separator is not installed: the words were heard on the mix' }));
    q('hear-again')!.click();
    await settle(() => expect((q('hear-dialog') as HTMLDialogElement).open).toBe(true));
    q('hear-confirm')!.click();
    await settle(() => expect(page.notice()).toContain('the voice separator is not installed'));
  });

  it('is only the server\'s state: the unsaved guard does not fire', async () => {
    const { page, q, settle } = await setup();
    q('hear-again')!.click();
    await settle(() => expect((q('hear-dialog') as HTMLDialogElement).open).toBe(true));
    q('hear-confirm')!.click();
    await settle(() => expect(page.piece().songMap.wordsSource).toBe('heard-voice'));
    expect(page.store().dirty()).toBe(false);
  });

  it('can be cancelled with the button, and nothing is asked of the server', async () => {
    const { port, q, settle } = await setup();
    const transcribe = vi.spyOn(port, 'transcribe');
    q('hear-again')!.click();
    await settle(() => expect((q('hear-dialog') as HTMLDialogElement).open).toBe(true));
    q('hear-cancel')!.click();
    await settle(() => expect((q('hear-dialog') as HTMLDialogElement).open).toBe(false));
    expect(transcribe).not.toHaveBeenCalled();
  });
});
