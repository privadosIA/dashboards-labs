import { TestBed } from '@angular/core/testing';
import { answerConfirm, confirmIsOpen } from '@lab/confirm-ui/testing';
import { provideLabForms } from '@lab/forms-kit';
import { firstValueFrom, Observable, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';

import { InMemoryVideoclip } from '../../port/in-memory.adapter';
import type { Chop, ChopOptions } from '../../port/model';
import { VideoclipFailed } from '../../port/port';
import { VIDEOCLIP } from '../../port/tokens';
import { provideVideoclip } from '../../provide-videoclip';
import { VideoclipPage } from '../videoclip.page';
import { VideoclipStore } from '../videoclip.store';
import { toChopOptions, toFormModel } from './chop-step';
import { ChopStep } from './chop-step';
import { By } from '@angular/platform-browser';

describe('toChopOptions', () => {
  it('sends the limits only for the automatic way', () => {
    expect(toChopOptions({ way: 'auto', minSeconds: 4, maxSeconds: 8, everySeconds: 6, size: '1280x720', fps: 25, audio: 'aac' }, false, false)).toEqual({ way: 'auto', minSeconds: 4, maxSeconds: 8, size: '1280x720', fps: 25, audio: 'aac' });
  });

  it('sends the length of a piece only for the fixed way', () => {
    expect(toChopOptions({ way: 'fixed', minSeconds: 4, everySeconds: 6 }, false, false)).toEqual({ way: 'fixed', everySeconds: 6 });
  });

  it('sends the tail only when the song has a silent end, and keep edits only when there is a chop', () => {
    expect(toChopOptions({ way: 'line', tail: 'outro', keepEdits: true }, false, false)).toEqual({ way: 'line' });
    expect(toChopOptions({ way: 'line', tail: 'outro', keepEdits: true }, true, true)).toEqual({ way: 'line', tail: 'outro', keepEdits: true });
  });

  it('leaves out what is empty', () => {
    expect(toChopOptions({ way: 'auto', minSeconds: null, maxSeconds: '', size: ' ', fps: null }, false, false)).toEqual({ way: 'auto' });
  });
});

describe('the Chop step: adjusting a piece and hearing the words again', () => {
  const SONG = { project: 'lluvia', track: 'lluvia-1', variant: 0 };
  const go = <T>(o: Observable<T>) => firstValueFrom(o);
  const q = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  const all = (el: HTMLElement, id: string) => [...el.querySelectorAll(`[data-testid="${id}"]`)] as HTMLElement[];

  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  });

  async function open(doubtful: number[] = [], chopOptions: ChopOptions = { tail: 'outro' }) {
    const port = new InMemoryVideoclip();
    await go(port.chop(SONG, chopOptions));
    const state = (port as unknown as { states: Map<string, { chop: Chop }> }).states.get('lluvia/lluvia-1/0')!;
    state.chop = {
      ...state.chop,
      // The in-memory chop badges some pieces by itself: the test says which ones are.
      pieces: state.chop.pieces.map((p) => ({ ...p, doubtful: doubtful.includes(p.n), lines: p.lines.map((l) => ({ ...l, heard: doubtful.includes(p.n) ? ('doubtful' as const) : ('yes' as const) })) })),
    };
    TestBed.configureTestingModule({ providers: [provideLabForms(), provideVideoclip({ lang: 'en', memory: true }), { provide: VIDEOCLIP, useValue: port }] });
    const fixture = TestBed.createComponent(VideoclipPage);
    for (const [k, v] of Object.entries({ project: SONG.project, track: SONG.track, variant: String(SONG.variant) })) fixture.componentRef.setInput(k, v);
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    await settle();
    const el = fixture.nativeElement as HTMLElement;
    // A chopped song opens at the first step with something left: the test goes back to the Chop.
    (el.querySelector('[data-testid="step-chop"]') as HTMLElement).click();
    await settle();
    const type = async (id: string, value: string) => {
      const input = q(el, id) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await settle();
    };
    const click = async (id: string) => {
      q(el, id)?.click();
      await settle();
    };
    return { port, el, settle, type, click, fixture, store: fixture.debugElement.injector.get(VideoclipStore) };
  }

  it('offers Adjust on every piece but the outro, and the badge of a piece not sung as written opens the same window on that piece', async () => {
    const { el, click, port, settle } = await open([3]);
    const total = (await go(port.load(SONG))).chop!.pieces.length;
    expect(all(el, 'chop-adjust').length).toBe(total - 1);
    expect(all(el, 'chop-doubtful').length).toBe(1);
    expect(q(el, 'adjust-piece')?.hasAttribute('open')).toBe(false);
    q(el, 'chop-doubtful')?.click();
    await settle();
    await click('adjust-close');
    expect(q(el, 'adjust-piece')?.hasAttribute('open')).toBe(false);
    q(el, 'chop-doubtful')?.click();
    await settle();
    expect(q(el, 'adjust-piece')?.hasAttribute('open')).toBe(true);
    expect(q(el, 'adjust-title')?.textContent).toContain('Adjust piece 3');
  });

  it('opens on the piece it was sent to, once: the launch summary goes to the first doubtful piece', async () => {
    const scroll = vi.fn();
    (Element.prototype as unknown as { scrollIntoView: unknown }).scrollIntoView = scroll;
    const { el, store, settle, click } = await open([3]);
    store.goToPiece('chop', 3);
    await settle();
    await click('step-treatment');
    store.goToPiece('chop', 3);
    await settle();
    expect(scroll).toHaveBeenCalled();
    expect(scroll.mock.contexts.every((c: unknown) => (c as HTMLElement).dataset['piece'] === '3')).toBe(true);
    expect(store.focusPiece()).toBeNull();
    expect(el.querySelector('[data-testid="chop-piece"][data-piece="3"]')).toBeTruthy();
  });

  it('shows the lines with what the server heard of each and says it moves cuts, not words', async () => {
    const { el, settle } = await open([3]);
    q(el, 'chop-doubtful')?.click();
    await settle();
    expect(q(el, 'adjust-piece')?.hasAttribute('open')).toBe(true);
    expect(q(el, 'adjust-title')?.textContent).toContain('Adjust piece 3');
    expect(all(el, 'adjust-line')[0]?.textContent).toContain('not sung as written');
    expect(all(el, 'adjust-line')[0]?.dataset['heard']).toBe('doubtful');
    expect(q(el, 'adjust-piece')?.textContent).toContain('They do not change the words the model sang');
  });

  it('moves the start of a piece, shows the cuts are by hand and keeps them for the next chop', async () => {
    const { el, settle, type, click, port } = await open();
    const spy = vi.spyOn(port, 'chop');
    el.querySelector<HTMLElement>('[data-testid="chop-adjust"][data-n="2"]')?.click();
    await settle();
    const before = (await go(port.load(SONG))).chop!.pieces[1].start;
    await type('adjust-move-at', String(before + 0.2));
    await click('adjust-nosnap');
    await click('adjust-move');
    const after = (await go(port.load(SONG))).chop!.pieces[1];
    expect(after.start).toBeCloseTo(before + 0.2, 1);
    expect(after.cut).toBe('hand');
    expect(q(el, 'chop-by-hand')).toBeTruthy();
    q(el, 'chop-run')?.click();
    await settle();
    expect(spy.mock.calls.at(-1)?.[1]).toMatchObject({ keepEdits: true });
  });

  describe('a chop that would throw the hand work away', () => {
    async function withHandWork(unticked: boolean) {
      const ctx = await open();
      ctx.el.querySelector<HTMLElement>('[data-testid="chop-adjust"][data-n="2"]')?.click();
      await ctx.settle();
      await ctx.click('adjust-join');
      await ctx.click('adjust-close');
      expect(q(ctx.el, 'chop-by-hand')).toBeTruthy();
      if (unticked) {
        const step = ctx.fixture.debugElement.query(By.directive(ChopStep)).componentInstance as unknown as { model: { update: (f: (m: Record<string, unknown>) => Record<string, unknown>) => void } };
        step.model.update((m) => ({ ...m, keepEdits: false }));
        await ctx.settle();
      }
      return { ...ctx, chop: vi.spyOn(ctx.port, 'chop') };
    }

    it('asks before chopping when the cuts or lines corrected by hand are not kept, and sends nothing until it is answered', async () => {
      const ctx = await withHandWork(true);
      await ctx.click('chop-run');
      expect(q(ctx.el, 'chop-guard-question')?.textContent).toContain('would throw them away');
      expect(ctx.chop).not.toHaveBeenCalled();
      await ctx.click('chop-guard-cancel');
      expect(q(ctx.el, 'chop-guard')).toBeNull();
      expect(ctx.chop).not.toHaveBeenCalled();
    });

    it('keeps the hand work and chops, or throws it away and chops, as the person says', async () => {
      const keep = await withHandWork(true);
      await keep.click('chop-run');
      await keep.click('chop-guard-keep');
      expect(keep.chop.mock.calls.at(-1)?.[1]).toMatchObject({ keepEdits: true });
      expect(q(keep.el, 'chop-guard')).toBeNull();
    });

    it('throws the hand work away only when told so', async () => {
      const ctx = await withHandWork(true);
      await ctx.click('chop-run');
      await ctx.click('chop-guard-replace');
      expect(ctx.chop.mock.calls.at(-1)?.[1]).not.toMatchObject({ keepEdits: true });
    });

    it('does not ask when the hand work is kept (the usual case: it is ticked for the person)', async () => {
      const ctx = await withHandWork(false);
      await ctx.click('chop-run');
      expect(q(ctx.el, 'chop-guard')).toBeNull();
      expect(ctx.chop.mock.calls.at(-1)?.[1]).toMatchObject({ keepEdits: true });
    });
  });

  it('will not send a time outside the piece, and offers no move on the first piece or join on the last one', async () => {
    const { el, settle, type, store } = await open();
    el.querySelector<HTMLElement>('[data-testid="chop-adjust"][data-n="2"]')?.click();
    await settle();
    await type('adjust-move-at', '0');
    expect((q(el, 'adjust-move') as HTMLButtonElement).disabled).toBe(true);
    await type('adjust-split-at', '9999');
    expect((q(el, 'adjust-split') as HTMLButtonElement).disabled).toBe(true);
    el.querySelector<HTMLElement>('[data-testid="chop-adjust"][data-n="1"]')?.click();
    await settle();
    expect(q(el, 'adjust-first')).toBeTruthy();
    expect(q(el, 'adjust-move')).toBeNull();
    expect((q(el, 'adjust-delete') as HTMLButtonElement).disabled).toBe(true);
    const last = store.chop()!.pieces.filter((p) => !p.outro).at(-1)!.n;
    el.querySelector<HTMLElement>(`[data-testid="chop-adjust"][data-n="${last}"]`)?.click();
    await settle();
    expect((q(el, 'adjust-join') as HTMLButtonElement).disabled).toBe(true);
  });

  it('splits a piece, joins two and follows the piece when a cut is deleted', async () => {
    const { el, settle, click, store } = await open();
    const total = store.chop()!.pieces.length;
    el.querySelector<HTMLElement>('[data-testid="chop-adjust"][data-n="2"]')?.click();
    await settle();
    await click('adjust-split');
    expect(store.chop()!.pieces.length).toBe(total + 1);
    await click('adjust-join');
    expect(store.chop()!.pieces.length).toBe(total);
    await click('adjust-delete');
    await answerConfirm('yes');
    expect(store.chop()!.pieces.length).toBe(total - 1);
    expect(q(el, 'adjust-title')?.textContent).toContain('Adjust piece 1');
  });

  it('shows the words of the server when it refuses, leaves the pieces as they were and stays open', async () => {
    const { el, settle, click, port, store } = await open();
    port.editChop = () => throwError(() => new VideoclipFailed('refused', 422, 'a cut at 6 s must stay between 0 s and 12 s'));
    const total = store.chop()!.pieces.length;
    el.querySelector<HTMLElement>('[data-testid="chop-adjust"][data-n="2"]')?.click();
    await settle();
    await click('adjust-split');
    expect(q(el, 'adjust-failure')?.textContent).toContain('must stay between 0 s and 12 s');
    expect(store.chop()!.pieces.length).toBe(total);
    expect(q(el, 'adjust-piece')?.hasAttribute('open')).toBe(true);
  });

  const text = (el: HTMLElement, id: string) => q(el, id)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

  it('offers to hear the words again only when a piece is badged or the cuts followed the beats', async () => {
    const clean = await open([]);
    expect(q(clean.el, 'hear-words')).toBeNull();
    TestBed.resetTestingModule();
    const badged = await open([2, 5]);
    expect(q(badged.el, 'hear-words')).toBeTruthy();
    expect(text(badged.el, 'hear-intro')).toContain('only moves their times');
    expect(text(badged.el, 'hear-time')).toMatch(/It takes about \d+ min on the mix and about \d+ min with the voice separated\./);
    expect((q(badged.el, 'hear-auto') as HTMLInputElement).checked).toBe(true);
    TestBed.resetTestingModule();
    const beats = await open([]);
    beats.store.clip.update((c) => ({ ...c, chop: { ...c.chop!, cutBy: 'beats' as const } }));
    await beats.settle();
    expect(text(beats.el, 'hear-intro')).toContain('follow the beats');
  });

  it('hears the words again and chops again keeping the hand cuts, and says how many pieces were badged before and now', async () => {
    const { el, settle, click, port, store } = await open([2, 5]);
    const hear = vi.spyOn(port, 'hearWords');
    const chop = vi.spyOn(port, 'chop');
    expect(store.badged()).toBe(2);
    await click('hear-yes');
    await click('hear-run');
    expect(hear).toHaveBeenCalledTimes(1);
    expect(hear.mock.calls[0][1]).toEqual({ separate: true });
    expect(chop.mock.calls.at(-1)?.[1]).toMatchObject({ keepEdits: true });
    await settle();
    expect(text(el, 'hear-counts')).toBe('Pieces not sung as written: 2 before, 0 now.');
    expect(text(el, 'hear-verdict')).toContain('No piece is badged now.');
    expect(text(el, 'hear-source')).toBe('Heard on the separated voice.');
    expect(store.badged()).toBe(0);
  });

  it('sends auto, yes and no as the server expects, and asks again for the piece it was told', async () => {
    const { settle, click, port, store } = await open([2]);
    const hear = vi.spyOn(port, 'hearWords');
    store.wordsPiece.set(null);
    await click('hear-run');
    expect(hear.mock.calls[0][1]).toEqual({ separate: 'auto' });
    await settle();
    expect(store.wordsPiece()).toBe('memory-piece');
    store.clip.update((c) => ({ ...c, chop: { ...c.chop!, pieces: c.chop!.pieces.map((p) => (p.n === 2 ? { ...p, doubtful: true } : p)) } }));
    await settle();
    await click('hear-no');
    await click('hear-run');
    expect(hear.mock.calls[1][1]).toEqual({ piece: 'memory-piece', separate: false });
  });

  it('says there is no piece of the song and sends no new chop', async () => {
    const { el, click, port } = await open([2]);
    const chop = vi.spyOn(port, 'chop');
    port.hearWords = () => throwError(() => new VideoclipFailed('notFound', 0, 'no piece of this song'));
    await click('hear-run');
    expect(text(el, 'hear-no-piece')).toContain('There is no piece of this song in Music in motion');
    expect(chop).not.toHaveBeenCalled();
    expect(q(el, 'videoclip-failure')).toBeNull();
  });

  it('shows the words of the server when hearing is refused and makes no new chop', async () => {
    const { el, click, port, store } = await open([2]);
    const chop = vi.spyOn(port, 'chop');
    port.hearWords = () => throwError(() => new VideoclipFailed('busy', 409, 'a run is in progress'));
    const pieces = store.chop()!.pieces.length;
    await click('hear-run');
    expect(text(el, 'videoclip-failure')).toContain('a run is in progress');
    expect(chop).not.toHaveBeenCalled();
    expect(store.chop()!.pieces.length).toBe(pieces);
    expect((q(el, 'hear-run') as HTMLButtonElement).disabled).toBe(false);
  });

  it('says the words were heard when the chop that follows is refused', async () => {
    const { el, click, port } = await open([2]);
    port.chop = () => throwError(() => new VideoclipFailed('refused', 422, 'the chop is refused'));
    await click('hear-run');
    expect(text(el, 'hear-chop-refused')).toContain('The words were heard, but the new chop was refused:');
    expect(text(el, 'videoclip-failure')).toContain('the chop is refused');
  });

  it('keeps the buttons of the step off while it works and says how long it takes', async () => {
    const { el, settle, port } = await open([2]);
    let release: (() => void) | undefined;
    port.hearWords = () => new Observable((o) => { release = () => { o.next({ piece: 'p' }); o.complete(); }; });
    q(el, 'hear-run')?.click();
    await settle();
    expect(text(el, 'hear-working')).toMatch(/Hearing the song: about \d+ to \d+ min\./);
    expect((q(el, 'hear-run') as HTMLButtonElement).disabled).toBe(true);
    expect((q(el, 'chop-run') as HTMLButtonElement).disabled).toBe(false);
    release?.();
    await settle();
  });

  describe('the player of a piece', () => {
    let play: ReturnType<typeof vi.spyOn>;
    beforeEach(() => {
      play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
      vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
      vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
    });
    afterEach(() => {
      play.mockRestore();
    });

    const audioOf = (el: HTMLElement) => el.querySelector('[data-testid="piece-audio"]') as HTMLAudioElement;
    const moveTo = (el: HTMLElement, seconds: number) => {
      Object.defineProperty(audioOf(el), 'currentTime', { configurable: true, writable: true, value: seconds });
      audioOf(el).dispatchEvent(new Event('timeupdate'));
    };

    it('offers the sound of the piece above its lines, says what it is for and that a tone stands for it in memory mode', async () => {
      const { el, settle } = await open();
      el.querySelector<HTMLElement>('[data-testid="chop-adjust"][data-n="2"]')?.click();
      await settle();
      expect(audioOf(el)).toBeTruthy();
      expect(audioOf(el).getAttribute('src')?.startsWith('data:audio/wav;base64,')).toBe(true);
      expect(text(el, 'adjust-purpose')).toContain('Hear the piece and compare it with its lines');
      expect(text(el, 'player-standin')).toContain('A tone stands for the sound');
      expect(play).not.toHaveBeenCalled();
    });

    it('lights the line being sung as the sound moves, and a click on a line plays from its start', async () => {
      const { el, settle, store } = await open();
      store.clip.update((c) => ({
        ...c,
        chop: { ...c.chop!, pieces: c.chop!.pieces.map((p) => (p.n === 2 ? { ...p, lines: [{ text: 'First', start: p.start, end: p.start + 2 }, { text: 'Second', start: p.start + 2, end: p.start + 4 }] } : p)) },
      }));
      await settle();
      const piece = store.chop()!.pieces[1];
      el.querySelector<HTMLElement>('[data-testid="chop-adjust"][data-n="2"]')?.click();
      await settle();
      const lines = () => all(el, 'adjust-line');
      expect(lines().length).toBe(2);
      expect(lines().some((l) => l.getAttribute('aria-current') === 'true')).toBe(false);
      moveTo(el, 0.5);
      await settle();
      expect(lines().map((l) => l.getAttribute('aria-current'))).toEqual(['true', null]);
      expect(lines()[0].classList.contains('line--now')).toBe(true);
      all(el, 'adjust-line-play')[1].click();
      await settle();
      expect(audioOf(el).currentTime).toBeCloseTo(2, 5);
      expect(play).toHaveBeenCalledTimes(1);
      expect(lines().map((l) => l.getAttribute('aria-current'))).toEqual([null, 'true']);
      expect(text(el, 'player-time')).toContain(`At ${Math.round((piece.start + 2) * 10) / 10} s of the song.`);
    });

    it('goes when the window is closed, and starts over after the piece is edited', async () => {
      const { el, settle, click } = await open();
      el.querySelector<HTMLElement>('[data-testid="chop-adjust"][data-n="2"]')?.click();
      await settle();
      moveTo(el, 1);
      await settle();
      expect(text(el, 'player-time')).toContain('At ');
      await click('adjust-split');
      expect(text(el, 'player-time')).toContain('Starts at');
      await click('adjust-close');
      expect(el.querySelector('[data-testid="piece-audio"]')).toBeNull();
    });

    it('says in words that the sound cannot be played and keeps the window working', async () => {
      const { el, settle } = await open();
      el.querySelector<HTMLElement>('[data-testid="chop-adjust"][data-n="2"]')?.click();
      await settle();
      audioOf(el).dispatchEvent(new Event('error'));
      await settle();
      expect(text(el, 'player-failed')).toContain('cannot be played');
      expect((q(el, 'adjust-split') as HTMLButtonElement).disabled).toBe(false);
    });

    it('has no player to press on a piece with no sound, and the lines are not buttons then', async () => {
      const { el, settle, port } = await open();
      port.pieceAudio = () => null;
      el.querySelector<HTMLElement>('[data-testid="chop-adjust"][data-n="2"]')?.click();
      await settle();
      expect(text(el, 'player-none')).toContain('no sound to play');
      expect(all(el, 'adjust-line-play').every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
    });
  });

  describe('undoing the edits of the cuts', () => {
    const adjust = async (open_: Awaited<ReturnType<typeof open>>, n: number) => {
      open_.el.querySelector<HTMLElement>(`[data-testid="chop-adjust"][data-n="${n}"]`)?.click();
      await open_.settle();
    };

    it('says what a join did, offers to undo it with what it will undo, and puts the pieces back', async () => {
      const ctx = await open();
      const { el, click, store } = ctx;
      const total = store.chop()!.pieces.length;
      await adjust(ctx, 2);
      expect(q(el, 'history-undo')).toBeNull();
      await click('adjust-join');
      expect(text(el, 'history-did')).toMatch(/^Joined pieces 2 and 3: piece 2 is now .+ to .+\.$/);
      expect(store.chop()!.pieces.length).toBe(total - 1);
      expect(text(el, 'history-undo')).toBe('Undo: joined pieces 2 and 3');
      expect((q(el, 'history-redo') as HTMLButtonElement).disabled).toBe(true);
      expect(text(el, 'history-limit')).toContain('cannot bring back the prompts');
      await click('history-undo');
      expect(store.chop()!.pieces.length).toBe(total);
      expect(text(el, 'history-did')).toBe('Undone: pieces 2 and 3 are apart again.');
      expect(text(el, 'history-redo')).toBe('Redo: joined pieces 2 and 3');
      await click('history-redo');
      expect(store.chop()!.pieces.length).toBe(total - 1);
    });

    it('follows the piece when a cut is deleted and says which piece is now the long one', async () => {
      const ctx = await open();
      await adjust(ctx, 3);
      await ctx.click('adjust-delete');
      await answerConfirm('yes');
      expect(text(ctx.el, 'adjust-title')).toContain('Adjust piece 2');
      expect(text(ctx.el, 'history-did')).toMatch(/^Deleted the cut of piece 3: piece 2 is now .+ to .+\.$/);
    });

    it('says before an edit that the prompts of the pieces that change are written again, and after it how many were dropped', async () => {
      const ctx = await open();
      const prompt = (n: number) => ({ n, imagePrompt: 'i', videoPrompt: 'v', camera: '', cast: [], singerOnCamera: false, continuityNote: '', by: 'director' });
      ctx.store.clip.update((c) => ({ ...c, direction: { ...c.direction, prompts: [prompt(1), prompt(2), prompt(3)] } }));
      await adjust(ctx, 2);
      expect(text(ctx.el, 'history-prompts-note')).toContain('those of the pieces whose limits change are written again');
      await ctx.click('adjust-join');
      expect(text(ctx.el, 'history-dropped')).toContain('The server dropped 3 prompts');
    });

    it('starts clean when the window opens on a piece, and shows the buttons in the step when the window is closed', async () => {
      const ctx = await open();
      const { el, click, store } = ctx;
      await adjust(ctx, 2);
      await click('adjust-join');
      await click('adjust-close');
      expect(q(el, 'history-undo')).toBeTruthy();
      expect(text(el, 'history-did')).toContain('Joined pieces 2 and 3');
      await adjust(ctx, 4);
      expect(q(el, 'history-did')).toBeNull();
      expect(text(el, 'history-undo')).toBe('Undo: joined pieces 2 and 3');
      await click('adjust-close');
      const total = store.chop()!.pieces.length;
      await click('history-undo');
      expect(store.chop()!.pieces.length).toBe(total + 1);
    });

    it('goes when the song is chopped again, and shows the server\'s words under the buttons when an undo is refused', async () => {
      const ctx = await open();
      const { el, click, port } = ctx;
      await adjust(ctx, 2);
      await click('adjust-join');
      await click('adjust-close');
      port.editChop = () => throwError(() => new VideoclipFailed('busy', 409, 'a run is in progress'));
      await click('history-undo');
      expect(text(el, 'history-failure')).toBe('a run is in progress');
      expect(q(el, 'history-undo')).toBeTruthy();
      await click('chop-run');
      expect(q(el, 'history-undo')).toBeNull();
    });
  });

  describe('taking the hand cuts away', () => {
    const adjust = async (ctx: Awaited<ReturnType<typeof open>>, n: number) => {
      ctx.el.querySelector<HTMLElement>(`[data-testid="chop-adjust"][data-n="${n}"]`)?.click();
      await ctx.settle();
    };
    const edits = async (ctx: Awaited<ReturnType<typeof open>>) => {
      await adjust(ctx, 2);
      await ctx.click('adjust-join');
      await ctx.click('adjust-split');
      await ctx.click('adjust-delete');
      await answerConfirm('yes');
      await ctx.click('adjust-close');
    };

    it('does not offer Undo all with no edit or with one, and offers it from two', async () => {
      const ctx = await open();
      expect(q(ctx.el, 'reset-undo-all')).toBeNull();
      expect(q(ctx.el, 'reset-automatic')).toBeNull();
      await adjust(ctx, 2);
      await ctx.click('adjust-join');
      await ctx.click('adjust-close');
      expect(q(ctx.el, 'reset-undo-all')).toBeNull();
      expect(q(ctx.el, 'reset-automatic')).toBeTruthy();
      await adjust(ctx, 3);
      await ctx.click('adjust-split');
      await ctx.click('adjust-close');
      expect(q(ctx.el, 'reset-undo-all')).toBeTruthy();
    });

    it('asks first, says how many edits, closes with Cancel or Escape and does nothing', async () => {
      const ctx = await open();
      const before = fingerprintOf(ctx.store);
      await edits(ctx);
      const edited = fingerprintOf(ctx.store);
      await ctx.click('reset-undo-all');
      expect(text(ctx.el, 'reset-question')).toBe('Undo the 3 edits? The cuts go back to how they were when you started. The prompts the server dropped do not come back.');
      await ctx.click('reset-no');
      expect(q(ctx.el, 'reset-confirm')).toBeNull();
      await ctx.click('reset-undo-all');
      q(ctx.el, 'reset-confirm')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await ctx.settle();
      expect(q(ctx.el, 'reset-confirm')).toBeNull();
      expect(fingerprintOf(ctx.store)).toBe(edited);
      expect(edited).not.toBe(before);
    });

    it('undoes all the edits once confirmed, says so and leaves Redo to go forward', async () => {
      const ctx = await open();
      const before = fingerprintOf(ctx.store);
      await edits(ctx);
      await ctx.click('reset-undo-all');
      await ctx.click('reset-yes');
      expect(fingerprintOf(ctx.store)).toBe(before);
      expect(text(ctx.el, 'reset-result')).toBe('Undone 3 of 3 edits.');
      expect(q(ctx.el, 'reset-undo-all')).toBeNull();
      expect(text(ctx.el, 'history-redo')).toMatch(/^Redo: /);
    });

    it('stops at a refusal, says how far it got and shows the server\'s words', async () => {
      const ctx = await open();
      await edits(ctx);
      const real = ctx.port.editChop.bind(ctx.port);
      let calls = 0;
      ctx.port.editChop = (song, edit) => (++calls === 2 ? throwError(() => new VideoclipFailed('busy', 409, 'a run is in progress')) : real(song, edit));
      await ctx.click('reset-undo-all');
      await ctx.click('reset-yes');
      expect(text(ctx.el, 'reset-result')).toBe('Stopped: undone 1 of 3 edits.');
      expect(text(ctx.el, 'history-failure')).toBe('a run is in progress');
      expect(q(ctx.el, 'reset-undo-all')).toBeTruthy();
    });

    it('names the options of the chop on the server before going back to the automatic cuts, and chops again without the hand cuts', async () => {
      const ctx = await open([], { way: 'line', size: '1024x576', fps: 24, audio: 'pcm', tail: 'outro' });
      await adjust(ctx, 2);
      await ctx.click('adjust-join');
      await ctx.click('adjust-close');
      const chop = vi.spyOn(ctx.port, 'chop');
      await ctx.click('reset-automatic');
      expect(text(ctx.el, 'reset-question')).toBe(
        'Chop the song again with the options of the chop on the server (one piece per sung line, 1024x576, 24 fps, PCM sound, silent end kept as a last piece) and without the cuts made by hand? The hand cuts are replaced, the prompts of the pieces that change are written again and the undo history is emptied.',
      );
      await ctx.click('reset-yes');
      expect(chop.mock.calls[0][1]).toMatchObject({ way: 'line', size: '1024x576', fps: 24, audio: 'pcm', tail: 'outro', keepEdits: false });
      expect(ctx.store.chop()?.edited).toBeUndefined();
      expect(q(ctx.el, 'reset-automatic')).toBeNull();
      expect(q(ctx.el, 'chop-by-hand')).toBeNull();
      expect(model(ctx)['keepEdits']).toBe(false);
    });

    it('works after the page was opened again, with no history, and says a length it worked out was worked out', async () => {
      const ctx = await open([], { way: 'fixed', everySeconds: 6, tail: 'outro' });
      await adjust(ctx, 2);
      await ctx.click('adjust-join');
      await ctx.click('adjust-close');
      ctx.store.open(SONG);
      await ctx.settle();
      // A chopped song opens at the first step with something left: back to the Chop.
      await ctx.click('step-chop');
      expect(ctx.store.undoCount()).toBe(0);
      ctx.store.clip.update((c) => ({ ...c, chop: { ...c.chop!, inferred: ['everySeconds'] } }));
      await ctx.settle();
      await ctx.click('reset-automatic');
      expect(text(ctx.el, 'reset-question')).toContain('a piece every 6 s (worked out from the pieces)');
    });

    it('says the server does not keep the length when nobody knows it, and does nothing while something else runs', async () => {
      const ctx = await open([], { way: 'fixed', everySeconds: 6, tail: 'outro' });
      await adjust(ctx, 2);
      await ctx.click('adjust-join');
      await ctx.click('adjust-close');
      ctx.store.clip.update((c) => ({ ...c, chop: { ...c.chop!, options: { way: 'fixed', size: '1280x720', fps: 25 } } }));
      ctx.fixture.debugElement.query(By.directive(ChopStep)).componentInstance.model.update((m: Record<string, unknown>) => ({ ...m, everySeconds: null }));
      await ctx.settle();
      await ctx.click('reset-automatic');
      expect(text(ctx.el, 'reset-question')).toContain('a piece every so many seconds, as the form says');
      await ctx.click('reset-no');
      ctx.fixture.debugElement.query(By.directive(ChopStep)).componentInstance.model.update((m: Record<string, unknown>) => ({ ...m, everySeconds: 8 }));
      await ctx.settle();
      await ctx.click('reset-automatic');
      expect(text(ctx.el, 'reset-question')).toContain('a piece every 8 s, 1280x720');
      await ctx.click('reset-no');
      ctx.store.busy.set('chop');
      await ctx.settle();
      expect((q(ctx.el, 'reset-automatic') as HTMLButtonElement).disabled).toBe(true);
    });
  });

  describe('the form shows the options of the chop on the server', () => {
    it('is filled from the stored chop when the page opens the song, with a note, and the person\'s own choices are not undone by their chop or their edits', async () => {
      const ctx = await open([], { way: 'line', size: '1024x576', fps: 24, audio: 'pcm', tail: 'outro' });
      expect(model(ctx)).toMatchObject({ way: 'line', size: '1024x576', fps: 24, audio: 'pcm', tail: 'outro' });
      expect(text(ctx.el, 'chop-form-note')).toBe('The form shows the options of the chop that is on the server.');
      ctx.fixture.debugElement.query(By.directive(ChopStep)).componentInstance.model.update((m: Record<string, unknown>) => ({ ...m, way: 'section', size: '640x360' }));
      await ctx.settle();
      ctx.el.querySelector<HTMLElement>('[data-testid="chop-adjust"][data-n="2"]')?.click();
      await ctx.settle();
      await ctx.click('adjust-join');
      await ctx.click('adjust-close');
      expect(model(ctx)).toMatchObject({ way: 'section', size: '640x360' });
      await ctx.click('chop-run');
      expect(model(ctx)).toMatchObject({ way: 'section', size: '640x360' });
      expect(q(ctx.el, 'chop-form-note')).toBeNull();
    });
  });

  describe('the lines of a piece', () => {
    async function adjust(doubtful: number[] = [3]) {
      const ctx = await open(doubtful);
      q(ctx.el, doubtful.length ? 'chop-doubtful' : 'chop-adjust')?.click();
      await ctx.settle();
      return ctx;
    }

    it('corrects the text of a line: it shows corrected by hand, the piece is no longer badged, and the step says the lines are by hand and keeps them for the next chop', async () => {
      const { el, type, click, settle, store } = await adjust();
      expect(q(el, 'adjust-lines-pace')).toBeNull();
      await click('line-edit');
      expect((q(el, 'line-field') as HTMLInputElement).value).toBe('Line 3 of the song');
      expect(q(el, 'line-save')?.hasAttribute('disabled')).toBe(true);
      expect(q(el, 'line-problem')?.textContent).toContain('Change the text');
      await type('line-field', '  What  was   sung ');
      expect(q(el, 'line-problem')).toBeNull();
      await click('line-save');
      expect(q(el, 'line-form')).toBeNull();
      expect(store.chop()?.pieces[2].lines[0]).toMatchObject({ text: 'What was sung', edited: true, heard: 'yes' });
      expect(all(el, 'adjust-line')[0].textContent).toContain('What was sung');
      expect(q(el, 'line-corrected')?.textContent).toContain('corrected by hand');
      expect(q(el, 'adjust-lines-pace')?.textContent).toContain('even pace');
      expect(q(el, 'adjust-lines-notes')?.textContent).toContain('as they were heard');
      expect(q(el, 'chop-doubtful')).toBeNull();
      expect(q(el, 'chop-by-hand')).toBeTruthy();
      await settle();
      expect(store.editFailure()).toBeNull();
    });

    it('stops an empty text, an unchanged one and one over 300 letters before sending, and Escape closes the field and not the window', async () => {
      const { el, type, click, settle, port } = await adjust();
      const spy = vi.spyOn(port, 'editLines');
      await click('line-edit');
      await type('line-field', '   ');
      expect(q(el, 'line-problem')?.textContent).toContain('cannot be empty');
      expect(q(el, 'line-save')?.hasAttribute('disabled')).toBe(true);
      await type('line-field', 'x'.repeat(301));
      expect(q(el, 'line-problem')?.textContent).toContain('up to 300 letters');
      expect(q(el, 'line-field')?.getAttribute('aria-invalid')).toBe('true');
      (q(el, 'line-form') as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
      await settle();
      expect(spy).not.toHaveBeenCalled();
      q(el, 'line-form')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      await settle();
      expect(q(el, 'line-form')).toBeNull();
      expect(q(el, 'adjust-piece')?.hasAttribute('open')).toBe(true);
    });

    it('gives a line other times by adding it again with them and deleting the old one, and stops times outside the piece or unchanged', async () => {
      const { el, type, click, settle, port, store } = await adjust();
      const piece = store.chop()!.pieces[2];
      const old = piece.lines[0];
      const spy = vi.spyOn(port, 'editLines');
      await click('line-retime');
      expect(q(el, 'line-times-problem')?.textContent).toContain('Change the start or the end');
      await type('line-to', String(piece.end + 5));
      expect(q(el, 'line-times-problem')?.textContent).toContain('inside the piece');
      expect(q(el, 'line-times-save')?.hasAttribute('disabled')).toBe(true);
      await type('line-from', String(piece.start + 0.2));
      await type('line-to', String(piece.end - 0.2));
      expect(q(el, 'line-times-problem')).toBeNull();
      await click('line-times-save');
      await settle();
      expect(spy.mock.calls.map((c) => c[1])).toEqual([
        { op: 'add', piece: 3, after: 1, text: old.text, start: piece.start + 0.2, end: piece.end - 0.2 },
        { op: 'delete', piece: 3, line: 1 },
      ]);
      expect(store.chop()?.pieces[2].lines).toEqual([expect.objectContaining({ text: old.text, start: piece.start + 0.2, end: piece.end - 0.2, edited: true, heard: 'yes' })]);
      expect(q(el, 'line-times-form')).toBeNull();
      expect(store.editFailure()).toBeNull();
    });

    it('takes the start and the end of a line from the moment the player is at', async () => {
      const { el, click, settle, store } = await adjust();
      const piece = store.chop()!.pieces[2];
      await click('line-retime');
      expect(q(el, 'line-take-hint')?.textContent).toContain('Play the piece');
      expect(q(el, 'line-take-from')?.hasAttribute('disabled')).toBe(true);
      const audio = q(el, 'piece-audio') as HTMLAudioElement;
      Object.defineProperty(audio, 'currentTime', { configurable: true, writable: true, value: 1.234 });
      audio.dispatchEvent(new Event('timeupdate'));
      await settle();
      expect(q(el, 'line-take-hint')).toBeNull();
      expect(q(el, 'line-take-from')?.hasAttribute('disabled')).toBe(false);
      await click('line-take-from');
      Object.defineProperty(audio, 'currentTime', { configurable: true, writable: true, value: 3.456 });
      audio.dispatchEvent(new Event('timeupdate'));
      await settle();
      await click('line-take-to');
      expect((q(el, 'line-from') as HTMLInputElement).value).toBe(String(Math.round((piece.start + 1.234) * 100) / 100));
      expect((q(el, 'line-to') as HTMLInputElement).value).toBe(String(Math.round((piece.start + 3.456) * 100) / 100));
      expect(q(el, 'line-times-save')?.hasAttribute('disabled')).toBe(false);
    });

    it('takes back a line deleted by mistake with its text and its times, does it again, and offers it again after the next change', async () => {
      const { el, click, settle, store } = await adjust();
      const old = { ...store.chop()!.pieces[2].lines[0] };
      expect(q(el, 'lines-history')).toBeNull();
      await click('line-delete');
      await answerConfirm('yes');
      expect(store.chop()?.pieces[2].lines).toEqual([]);
      expect(q(el, 'lines-undo')?.textContent).toContain('Undo: deleted');
      expect(q(el, 'lines-undo')?.textContent).toContain(old.text);
      expect(q(el, 'lines-redo')?.hasAttribute('disabled')).toBe(true);
      await click('lines-undo');
      await settle();
      expect(store.chop()?.pieces[2].lines[0]).toMatchObject({ text: old.text, start: old.start, end: old.end });
      expect(all(el, 'adjust-line')).toHaveLength(1);
      expect(q(el, 'lines-redo')?.textContent).toContain('Redo: deleted');
      await click('lines-redo');
      await settle();
      expect(store.chop()?.pieces[2].lines).toEqual([]);
      await click('lines-undo');
      await settle();
      expect(store.chop()?.pieces[2].lines).toHaveLength(1);
      expect(store.editFailure()).toBeNull();
    });

    it('takes back a corrected text, an added line and new times, one after the other, from the last', async () => {
      const { el, type, click, settle, store } = await adjust();
      const piece = store.chop()!.pieces[2];
      const old = { ...piece.lines[0] };
      await click('line-edit');
      await type('line-field', 'What was sung');
      await click('line-save');
      await type('add-line-text', 'An added line');
      await type('add-line-from', String(piece.start + 0.1));
      await type('add-line-to', String(piece.start + 0.4));
      await click('add-line-run');
      expect(store.chop()?.pieces[2].lines.map((l) => l.text)).toEqual(['What was sung', 'An added line']);
      expect(q(el, 'lines-undo')?.textContent).toContain('Undo: added');
      await click('lines-undo');
      await settle();
      expect(store.chop()?.pieces[2].lines.map((l) => l.text)).toEqual(['What was sung']);
      expect(q(el, 'lines-undo')?.textContent).toContain('Undo: corrected');
      await click('lines-undo');
      await settle();
      expect(store.chop()?.pieces[2].lines[0]).toMatchObject({ text: old.text, start: old.start, end: old.end });
      expect(q(el, 'lines-undo')?.hasAttribute('disabled')).toBe(true);
    });

    it('takes back new times of a line and puts the old ones back', async () => {
      const { el, type, click, settle, store } = await adjust();
      const piece = store.chop()!.pieces[2];
      const old = { ...piece.lines[0] };
      await click('line-retime');
      await type('line-from', String(piece.start + 0.2));
      await type('line-to', String(piece.end - 0.2));
      await click('line-times-save');
      await settle();
      expect(store.chop()?.pieces[2].lines[0]).toMatchObject({ text: old.text, start: piece.start + 0.2, end: piece.end - 0.2 });
      expect(q(el, 'lines-undo')?.textContent).toContain('Undo: changed the times');
      await click('lines-undo');
      await settle();
      expect(store.chop()?.pieces[2].lines).toHaveLength(1);
      expect(store.chop()?.pieces[2].lines[0]).toMatchObject({ text: old.text, start: old.start, end: old.end });
    });

    it('does not offer to take back a change of the lines once the cuts are no longer the ones it was made on', async () => {
      const { el, click, settle, store } = await adjust();
      await click('line-delete');
      await answerConfirm('yes');
      expect(q(el, 'lines-undo')).toBeTruthy();
      store.editChop({ op: 'split', piece: 1, at: store.chop()!.pieces[0].start + 1 });
      await settle();
      expect(q(el, 'lines-history')).toBeNull();
      expect(store.lineUndoOf(3)).toBeNull();
    });

    it('offers the Undo of a piece in the window and in the list of that piece only, so it says which one was changed', async () => {
      const ctx = await adjust();
      const { el, click, settle, store } = ctx;
      await click('line-delete');
      await answerConfirm('yes');
      expect(q(el, 'lines-undo')).toBeTruthy();
      await click('adjust-close');
      expect(all(el, 'chop-undo-lines').map((b) => b.dataset['n'])).toEqual(['3']);
      expect(q(el, 'chop-undo-lines')?.getAttribute('title')).toContain('Undo: deleted');
      el.querySelector<HTMLElement>('[data-testid="chop-adjust"][data-n="2"]')?.click();
      await settle();
      expect(q(el, 'lines-history')).toBeNull();
      expect(store.lineUndoOf(2)).toBeNull();
      await click('adjust-close');
      await click('chop-undo-lines');
      await settle();
      expect(store.chop()?.pieces[2].lines).toHaveLength(1);
      expect(all(el, 'chop-undo-lines')).toHaveLength(0);
    });

    it('keeps the changes of each piece apart: a change in another piece is not taken back by this one', async () => {
      const ctx = await adjust();
      const { el, click, settle, store } = ctx;
      await click('line-delete');
      await answerConfirm('yes');
      await click('adjust-close');
      el.querySelector<HTMLElement>('[data-testid="chop-adjust"][data-n="2"]')?.click();
      await settle();
      await click('line-delete');
      await answerConfirm('yes');
      expect(store.lineUndoOf(2)?.piece).toBe(2);
      await click('lines-undo');
      await settle();
      expect(store.chop()?.pieces[1].lines).toHaveLength(1);
      expect(store.chop()?.pieces[2].lines).toHaveLength(0);
      expect(store.lineUndoOf(3)).not.toBeNull();
    });

    it('veils the window and nothing else while an edit started from it runs, and Stop waiting frees it and says so', async () => {
      const { el, click, settle, port, store } = await adjust();
      const answer = new Subject<Chop>();
      vi.spyOn(port, 'editLines').mockReturnValue(answer);
      await click('line-delete');
      await answerConfirm('yes');
      const content = q(el, 'adjust-piece')!.querySelector('lab-busy-scope > [data-testid="busy-content"]') as HTMLElement;
      expect(content.hasAttribute('inert')).toBe(true);
      expect(q(el, 'chop-step')!.hasAttribute('inert')).toBe(false);
      await new Promise((r) => setTimeout(r, 350));
      await settle();
      const veil = q(el, 'adjust-piece')!.querySelector('[data-testid="busy-veil"]');
      expect(veil?.textContent).toContain('Changing the lines…');
      expect((veil!.querySelector('[data-testid="busy-cancel"]') as HTMLElement).textContent?.trim()).toBe('Stop waiting');
      (veil!.querySelector('[data-testid="busy-cancel"]') as HTMLElement).click();
      await settle();
      expect(answer.observed).toBe(false);
      expect(content.hasAttribute('inert')).toBe(false);
      expect(q(el, 'adjust-stopped')?.textContent).toContain('You stopped waiting');
      expect(store.busy()).toBeNull();
    });

    it('maximizes and restores the window with its button and a double click on the bar, and the double click on a button of the bar does not', async () => {
      const { el, click, settle } = await adjust();
      const dialog = q(el, 'adjust-piece')!;
      const button = q(el, 'adjust-maximize')!;
      expect(dialog.classList.contains('modal--max')).toBe(false);
      expect(button.getAttribute('aria-pressed')).toBe('false');
      await click('adjust-maximize');
      expect(dialog.classList.contains('modal--max')).toBe(true);
      expect(button.getAttribute('aria-pressed')).toBe('true');
      await click('adjust-maximize');
      expect(dialog.classList.contains('modal--max')).toBe(false);
      q(el, 'adjust-bar')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      await settle();
      expect(dialog.classList.contains('modal--max')).toBe(true);
      button.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      await settle();
      expect(dialog.classList.contains('modal--max')).toBe(true);
    });

    it('closes on a press and a click on the dark area, but not when the press began inside the window (the end of a resize)', async () => {
      const { el, settle } = await adjust();
      const dialog = q(el, 'adjust-piece') as HTMLDialogElement;
      vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue({ left: 100, top: 100, right: 500, bottom: 400, width: 400, height: 300, x: 100, y: 100, toJSON: () => ({}) });
      const press = (x: number, y: number) => dialog.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: x, clientY: y }));
      const click = (x: number, y: number) => dialog.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
      press(300, 450);
      click(300, 150);
      await settle();
      expect(dialog.hasAttribute('open')).toBe(true);
      press(20, 20);
      click(20, 20);
      await settle();
      expect(dialog.hasAttribute('open')).toBe(false);
    });

    it('asks in the shared confirmation before deleting a line, and Cancel sends nothing', async () => {
      const { el, click, port, store } = await adjust();
      const spy = vi.spyOn(port, 'editLines');
      await click('line-delete');
      expect(confirmIsOpen()).toBe(true);
      expect(document.querySelector('[data-testid="confirm-title"]')?.textContent).toContain('delete');
      expect(document.querySelector('[data-testid="confirm-last"]')?.textContent).toContain('You can undo it');
      await answerConfirm('no');
      expect(confirmIsOpen()).toBe(false);
      expect(spy).not.toHaveBeenCalled();
      await click('line-delete');
      await answerConfirm('yes');
      expect(spy).toHaveBeenCalledWith(expect.anything(), { op: 'delete', piece: 3, line: 1 });
      expect(all(el, 'adjust-line')).toHaveLength(0);
      expect(store.chop()?.pieces[2].lines).toEqual([]);
      expect(q(el, 'adjust-lines-notes')?.textContent).toContain('skip it');
    });

    it('adds a line with the times it is given, and one with none that finds no room before the first line', async () => {
      const { el, type, click, port, store } = await adjust([]);
      const spy = vi.spyOn(port, 'editLines');
      const piece = store.chop()!.pieces[0];
      await type('add-line-text', ' A new   line ');
      await type('add-line-from', String(piece.start + 0.5));
      expect(q(el, 'add-line-problem')?.textContent).toContain('together');
      expect(q(el, 'add-line-run')?.hasAttribute('disabled')).toBe(true);
      await type('add-line-to', String(piece.start + 1.5));
      expect(q(el, 'add-line-problem')).toBeNull();
      await click('add-line-run');
      expect(spy).toHaveBeenCalledWith(expect.anything(), { op: 'add', piece: 1, after: 1, text: 'A new line', start: piece.start + 0.5, end: piece.start + 1.5 });
      expect(store.chop()!.pieces[0].lines.map((l) => l.text)).toEqual(['Line 1 of the song', 'A new line']);
      expect((q(el, 'add-line-text') as HTMLInputElement).value).toBe('');
      const select = q(el, 'add-line-after') as HTMLSelectElement;
      select.value = '0';
      select.dispatchEvent(new Event('change'));
      await type('add-line-text', 'First of all');
      await click('add-line-run');
      expect(spy).toHaveBeenLastCalledWith(expect.anything(), { op: 'add', piece: 1, after: 0, text: 'First of all' });
      // the first line starts where the piece starts, so there is no room before it: the server's refusal asks for the times
      expect(q(el, 'add-line-need-times')).toBeTruthy();
      expect(store.chop()!.pieces[0].lines[0].text).toBe('Line 1 of the song');
    });

    it('stops times outside the piece, and says the times are needed when the server has no room for a line without them', async () => {
      const { el, type, click, port } = await adjust([]);
      await type('add-line-text', 'x');
      await type('add-line-from', '-3');
      await type('add-line-to', '1');
      expect(q(el, 'add-line-problem')?.textContent).toContain('inside the piece');
      await type('add-line-from', '');
      await type('add-line-to', '');
      vi.spyOn(port, 'editLines').mockReturnValue(throwError(() => new VideoclipFailed('refused', 422, 'there is no room for a line after line 1: give its start and its end')));
      await click('add-line-run');
      expect(q(el, 'adjust-failure')?.textContent).toContain('there is no room for a line after line 1');
      expect(q(el, 'add-line-need-times')?.textContent).toContain('give its start and its end');
      expect((q(el, 'add-line-text') as HTMLInputElement).value).toBe('x');
    });

    it('shows the words of the server when it refuses a correction, keeps the text typed and changes nothing', async () => {
      const { el, type, click, port, store } = await adjust();
      vi.spyOn(port, 'editLines').mockReturnValue(throwError(() => new VideoclipFailed('busy', 409, 'the song is being chopped')));
      const before = store.chop();
      await click('line-edit');
      await type('line-field', 'Something else');
      await click('line-save');
      expect(q(el, 'adjust-failure')?.textContent).toContain('the song is being chopped');
      expect((q(el, 'line-field') as HTMLInputElement).value).toBe('Something else');
      expect(store.chop()).toBe(before);
    });

    it('names the corrected lines in the question of Back to the automatic cuts, and offers it for lines alone', async () => {
      const { el, type, click, settle } = await adjust();
      await click('line-edit');
      await type('line-field', 'What was sung');
      await click('line-save');
      await click('adjust-close');
      await click('reset-automatic');
      await settle();
      expect(q(el, 'reset-question')?.textContent).toContain('The lines you corrected by hand are put back as the song was heard');
    });

    it('leaves Undo to the cuts: a line edit adds nothing to the history', async () => {
      const { el, click, type, store } = await adjust();
      await click('line-edit');
      await type('line-field', 'What was sung');
      await click('line-save');
      expect(store.nextUndo()).toBeNull();
      expect(q(el, 'history-undo')).toBeNull();
    });
  });

  /** The form's values, read from the step's own model. */
  function model(ctx: Awaited<ReturnType<typeof open>>): Record<string, unknown> {
    return (ctx.fixture.debugElement.query(By.directive(ChopStep)).componentInstance as unknown as { model: () => Record<string, unknown> }).model();
  }

  function fingerprintOf(store: VideoclipStore): string {
    return store.chop()!.pieces.map((p) => `${p.start}-${p.end}`).join('|');
  }
});

describe('toFormModel', () => {
  it('shows the options of a chop and keeps what the chop does not say', () => {
    expect(toFormModel({ way: 'auto', minSeconds: 3, maxSeconds: 6, size: '1024x576', fps: 24, audio: 'pcm', tail: 'outro' }, { way: 'line', everySeconds: 9, keepEdits: true })).toEqual({
      way: 'auto',
      minSeconds: 3,
      maxSeconds: 6,
      everySeconds: 9,
      size: '1024x576',
      fps: 24,
      audio: 'pcm',
      tail: 'outro',
      keepEdits: true,
    });
    expect(toFormModel({ way: 'fixed', everySeconds: 6 }, { minSeconds: 4 })).toEqual({ way: 'fixed', everySeconds: 6, minSeconds: 4 });
  });
});
