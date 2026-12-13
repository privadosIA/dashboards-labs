import { TestBed, type ComponentFixture } from '@angular/core/testing';
import '@lab/confirm-ui/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';

import { MUSIC_MOTION_OPTIONS } from '../core/options';
import { MUSIC_MOTION_LINKS } from '../core/external-links';
import { AnimationFailure, type AnimationPort, type Piece } from '@lab/animation-core';
import { InMemoryAnimation } from '../animation/in-memory.adapter';
import { ANIMATION, IN_MEMORY_ANIMATION } from '../animation/tokens';
import { stubStorage } from '../../testing/memory-storage';
import { PiecesPage } from './pieces.page';

const piece = (id: string, extra: Partial<Piece> = {}): Piece => ({
  id,
  title: `Song ${id}`,
  state: 'draft',
  progress: 0,
  source: { project: 'demo', trackId: 't', variant: 0 },
  style: 'typographic',
  level: 'simple',
  fps: 30,
  width: 1280,
  height: 720,
  createdAt: 1,
  estimate: { seconds: 150, frames: 1000 },
  sizeBytes: 0,
  ...extra,
});

/** What the page asked the server for each time: the page, the size and the search. */
type Asked = { limit: number; offset: number; q?: string; state?: string };

function create(initial: readonly Piece[], remove: (id: string) => unknown = () => of(undefined), lang: 'es' | 'en' = 'en') {
  stubStorage();
  sessionStorage.clear();
  let all = [...initial];
  const asked: Asked[] = [];
  let fail: unknown = null;
  const matching = (q: string | undefined) => (q ? all.filter((p) => p.title.toLowerCase().includes(q.toLowerCase())) : all);
  const piecesPage = vi.fn((query: Asked) => {
    asked.push({ limit: query.limit, offset: query.offset, ...(query.q ? { q: query.q } : {}), ...(query.state ? { state: query.state } : {}) });
    if (fail) return throwError(() => fail);
    const found = matching(query.q).filter((p) => !query.state || query.state.split(',').includes(p.state));
    return of({ items: found.slice(query.offset, query.offset + query.limit), total: found.length });
  });
  const countsAsked: { q?: string }[] = [];
  const piecesCounts = vi.fn((query: { q?: string }) => {
    countsAsked.push({ ...(query.q ? { q: query.q } : {}) });
    const found = matching(query.q);
    const counts = { draft: 0, queued: 0, running: 0, done: 0, failed: 0, total: found.length };
    for (const p of found) counts[p.state] += 1;
    return of(counts);
  });
  const removeCall = vi.fn(remove);
  const port = { piecesPage, piecesCounts, remove: removeCall } as unknown as AnimationPort;
  TestBed.configureTestingModule({ providers: [ { provide: MUSIC_MOTION_OPTIONS, useValue: { lang, client: 'dashboard-full' } },provideRouter([]), { provide: ANIMATION, useValue: port }] });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(PiecesPage);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return {
    fixture,
    el,
    asked,
    countsAsked,
    piecesPage,
    removeCall,
    navigate,
    /** The pieces the server holds from now on. */
    setPieces: (list: readonly Piece[]) => (all = [...list]),
    /** Makes the next reads fail with this, or work again with `null`. */
    failWith: (e: unknown) => (fail = e),
    text: () => el.textContent ?? '',
  };
}

const confirm = (testid: 'confirm' | 'cancel') => document.querySelector<HTMLButtonElement>(`[data-testid="${testid === 'confirm' ? 'confirm-yes' : 'confirm-no'}"]`)!;

/** Presses Delete on the first card and waits for the confirmation to be on screen. */
async function askToRemove(fixture: ComponentFixture<unknown>): Promise<void> {
  (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-testid="remove"]')!.click();
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

/** Presses a button of the confirmation and waits for what follows. */
async function answer(fixture: ComponentFixture<unknown>, testid: 'confirm' | 'cancel'): Promise<void> {
  confirm(testid).click();
  // The dialog tells the page it closed when its exit animation ends.
  await new Promise((r) => setTimeout(r, 300));
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('PiecesPage', () => {
  afterEach(() => {
    TestBed.inject(MatDialog).closeAll();
    vi.unstubAllGlobals();
  });

  it('says there are no pieces and points to the songs', () => {
    const { el, text } = create([]);
    expect(el.querySelector('[data-testid="empty"]')).not.toBeNull();
    expect(text()).toContain('There are no pieces yet.');
    expect(el.querySelector('a[href="/songs"]')).not.toBeNull();
  });

  it('lists a card per piece with its state, what it was made with and, when done, its size', () => {
    const { el } = create([piece('a', { state: 'done', progress: 100, sizeBytes: 8_400_000 }), piece('b', { style: 'illustrated', level: 'advanced', fps: 60 })]);
    const cards = el.querySelectorAll('app-piece-card');
    expect(cards).toHaveLength(2);
    expect(cards[0].querySelector('[data-testid="state"]')!.textContent).toBe('Done');
    expect(cards[0].querySelector('[data-testid="size"]')!.textContent).toContain('8.4 MB');
    expect(cards[0].textContent).toContain('Typographic · Simple · 30 fps · 1280×720');
    expect(cards[1].textContent).toContain('Illustrated · Advanced · 60 fps');
    expect(cards[1].querySelector('[data-testid="state"]')!.textContent).toBe('Draft');
  });

  it('shows the progress and the forecast of a piece that is being drawn, and reads the page again by itself while it is', () => {
    vi.useFakeTimers();
    try {
      const { fixture, el, setPieces, asked } = create([piece('a', { state: 'running', progress: 30 })]);
      const bar = () => el.querySelector('[data-testid="progress"]')!;
      expect(bar().getAttribute('aria-valuenow')).toBe('30');
      expect(el.textContent).toContain('30%');
      expect(el.textContent).toContain('Forecast: 3 min');
      setPieces([piece('a', { state: 'running', progress: 65 })]);
      vi.advanceTimersByTime(1500);
      fixture.detectChanges();
      expect(bar().getAttribute('aria-valuenow')).toBe('65');
      setPieces([piece('a', { state: 'done', progress: 100, sizeBytes: 1_000_000 })]);
      vi.advanceTimersByTime(1500);
      fixture.detectChanges();
      expect(el.querySelector('[data-testid="progress"]')).toBeNull();
      const reads = asked.length;
      vi.advanceTimersByTime(10_000);
      expect(asked).toHaveLength(reads);
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows the error of a piece that failed', () => {
    const { el } = create([piece('a', { state: 'failed', error: 'Chrome closed while drawing' })]);
    expect(el.querySelector('[data-testid="error"]')!.textContent).toContain('Chrome closed while drawing');
    expect(el.querySelector('[data-testid="state"]')!.textContent).toBe('Failed');
  });

  it('offers Export dataset on every card, also on a piece that is being drawn', () => {
    const { el } = create([piece('a', { state: 'done', progress: 100 }), piece('b', { state: 'running', progress: 30 })]);
    const buttons = el.querySelectorAll<HTMLButtonElement>('app-piece-card [data-testid="export-dataset"]');
    expect(buttons).toHaveLength(2);
    expect(buttons[0].textContent).toContain('Export dataset');
    expect(buttons[1].disabled).toBe(false);
  });

  it('opens a piece', () => {
    const { el, navigate } = create([piece('a')]);
    el.querySelector<HTMLButtonElement>('[data-testid="open"]')!.click();
    expect(navigate).toHaveBeenCalledWith(['/pieces/a']);
  });

  it('asks before deleting, and does nothing when the person says no', async () => {
    const { fixture, removeCall } = create([piece('a')]);
    await askToRemove(fixture);
    expect(document.body.textContent).toContain('Delete the piece');
    expect(document.body.textContent).toContain('Song a');
    await answer(fixture, 'cancel');
    expect(removeCall).not.toHaveBeenCalled();
  });

  it('deletes after the confirmation, and reads the page again', async () => {
    const { fixture, el, removeCall, asked, setPieces } = create([piece('a'), piece('b')], (id) => {
      setPieces([piece('b')]);
      return of(undefined, id);
    });
    await askToRemove(fixture);
    const before = asked.length;
    await answer(fixture, 'confirm');
    expect(removeCall).toHaveBeenCalledWith('a');
    expect(asked.length).toBe(before + 1);
    expect(el.querySelectorAll('app-piece-card')).toHaveLength(1);
    expect(el.textContent).toContain('Song b');
  });

  it('keeps the piece and shows the server\'s reason when it is being drawn', async () => {
    const { fixture, el } = create([piece('a', { state: 'running' })], () => throwError(() => new AnimationFailure('busy', 'piece "a" is being drawn: wait for it to end')));
    await askToRemove(fixture);
    await answer(fixture, 'confirm');
    expect(el.querySelector('[data-testid="refused"]')!.textContent).toContain('The piece is being drawn: piece "a" is being drawn: wait for it to end');
    expect(el.querySelectorAll('app-piece-card')).toHaveLength(1);
  });

  it('speaks Spanish when the language is Spanish', () => {
    const { text } = create([piece('a', { state: 'queued' })], undefined, 'es');
    expect(text()).toContain('En cola');
    expect(text()).toContain('Borrar');
  });

  it('asks the server for one page of ten, and for the next when the person goes on', async () => {
    const { fixture, el, asked } = create(Array.from({ length: 30 }, (_, i) => piece(`p${i}`)));
    fixture.detectChanges();
    expect(asked).toEqual([{ limit: 10, offset: 0 }]);
    expect(el.querySelectorAll('app-piece-card')).toHaveLength(10);
    expect(el.querySelector('mat-paginator')!.textContent).toContain('1 – 10 of 30');
    el.querySelector<HTMLButtonElement>('button.mat-mdc-paginator-navigation-next')!.click();
    fixture.detectChanges();
    expect(asked.at(-1)).toEqual({ limit: 10, offset: 10 });
    expect(el.querySelectorAll('app-piece-card')).toHaveLength(10);
    expect(el.querySelector('app-piece-card')!.textContent).toContain('Song p10');
    await askToRemove(fixture);
    expect(document.querySelector('[data-testid="confirm-yes"]')).not.toBeNull();
    await answer(fixture, 'cancel');
  });

  it('sends the search once, a moment after the last key, from the first page, and says when nothing matches', () => {
    vi.useFakeTimers();
    try {
      const { fixture, el, asked } = create(Array.from({ length: 30 }, (_, i) => piece(`p${i}`)));
      el.querySelector<HTMLButtonElement>('button.mat-mdc-paginator-navigation-next')!.click();
      fixture.detectChanges();
      asked.length = 0;
      const box = el.querySelector<HTMLInputElement>('[data-testid="filter-search"]')!;
      for (const text of ['p', 'p1', 'p12']) {
        box.value = text;
        box.dispatchEvent(new Event('input'));
      }
      expect(asked).toHaveLength(0);
      vi.advanceTimersByTime(300);
      fixture.detectChanges();
      expect(asked).toEqual([{ limit: 10, offset: 0, q: 'p12' }]);
      expect(el.querySelectorAll('app-piece-card')).toHaveLength(1);
      box.value = 'nothing like it';
      box.dispatchEvent(new Event('input'));
      vi.advanceTimersByTime(300);
      fixture.detectChanges();
      expect(el.querySelector('[data-testid="no-match"]')!.textContent).toContain('Nothing matches');
      expect(el.querySelector('[data-testid="empty"]')).toBeNull();
      expect(el.querySelector('[data-testid="filter-search"]')).not.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('draws a chip for all and one per state the server counted, with its number, and each card still shows its own state', () => {
    const { el } = create([piece('a', { state: 'done' }), piece('b', { state: 'failed' }), piece('c', { state: 'done' })]);
    const chips = [...el.querySelectorAll('[data-testid="list-filter"] .chip')].map((c) => c.textContent?.replace(/\s+/g, ' ').trim());
    expect(chips).toEqual(['All 3', 'Done 2', 'Failed 1']);
    expect(el.querySelector('[data-testid="filter-draft"]')).toBeNull();
    expect(el.querySelectorAll('app-piece-card [data-testid="state"]')).toHaveLength(3);
  });

  it('asks the server for the pieces of one state when a chip is chosen, and for all of them when All is', async () => {
    const { el, fixture, asked } = create([piece('a', { state: 'done' }), piece('b', { state: 'failed' }), piece('c', { state: 'done' })]);
    el.querySelector<HTMLButtonElement>('[data-testid="filter-done"]')!.click();
    fixture.detectChanges();
    expect(asked.at(-1)).toMatchObject({ state: 'done', offset: 0 });
    expect(el.querySelectorAll('app-piece-card')).toHaveLength(2);
    expect(el.querySelector('[data-testid="filter-done"]')!.getAttribute('aria-pressed')).toBe('true');
    // the numbers do not change with the chip: they count under the search only
    expect(el.querySelector('[data-testid="filter-failed"]')!.textContent).toContain('1');
    el.querySelector<HTMLButtonElement>('[data-testid="filter-all"]')!.click();
    fixture.detectChanges();
    expect(asked.at(-1)?.state).toBeUndefined();
    expect(el.querySelectorAll('app-piece-card')).toHaveLength(3);
  });

  it('counts under the search and reads the counts again after a delete', async () => {
    const { el, fixture, countsAsked, setPieces, removeCall } = create([piece('a', { state: 'done' }), piece('b', { state: 'failed' })], () => {
      setPieces([piece('b', { state: 'failed' })]);
      return of(undefined);
    });
    expect(countsAsked).toEqual([{}]);
    await askToRemove(fixture);
    await answer(fixture, 'confirm');
    expect(removeCall).toHaveBeenCalled();
    expect(countsAsked.length).toBe(2);
    expect(el.querySelector('[data-testid="filter-all"]')!.textContent).toContain('1');
  });

  it('says in the question of a delete that a piece being drawn will be cancelled', async () => {
    const { fixture } = create([piece('a', { state: 'running' })]);
    await askToRemove(fixture);
    expect(document.body.textContent).toContain('It is being generated; it will be cancelled.');
    await answer(fixture, 'cancel');
  });

  it('keeps the page and offers to try again when a read fails', () => {
    const { fixture, el, failWith, asked } = create([piece('a'), piece('b')]);
    failWith(new AnimationFailure('unavailable', 'the server did not answer'));
    // a failed read shows its words, and the cards that were on screen stay
    (fixture.componentInstance as unknown as { pager: { reload(): void } }).pager.reload();
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="load-failed"]')!.textContent).toContain('the server did not answer');
    expect(el.querySelectorAll('app-piece-card')).toHaveLength(2);
    failWith(null);
    const reads = asked.length;
    el.querySelector<HTMLButtonElement>('[data-testid="retry"]')!.click();
    fixture.detectChanges();
    expect(asked.length).toBe(reads + 1);
    expect(el.querySelector('[data-testid="load-failed"]')).toBeNull();
  });

  it('says a first read that failed, instead of saying there are no pieces', () => {
    const { fixture, el, failWith } = create([]);
    failWith(new AnimationFailure('unavailable', 'no server'));
    (fixture.componentInstance as unknown as { pager: { reload(): void } }).pager.reload();
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="load-failed"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="empty"]')).toBeNull();
  });

  describe('the example', () => {
    it('is offered in memory mode: pressing it loads the dataset and says so, and the pieces appear on two pages', async () => {
      stubStorage();
      const memory = new InMemoryAnimation({ pollMs: 10 });
      TestBed.configureTestingModule({ providers: [{ provide: MUSIC_MOTION_OPTIONS, useValue: { lang: 'en', client: 'dashboard-full', memory: true } }, provideRouter([]), { provide: ANIMATION, useValue: memory }, { provide: IN_MEMORY_ANIMATION, useValue: memory }] });
      const fixture = TestBed.createComponent(PiecesPage);
      fixture.detectChanges();
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelectorAll('app-piece-card')).toHaveLength(0);
      el.querySelector<HTMLButtonElement>('[data-testid="load-example"]')!.click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(el.querySelector('[data-testid="example-loaded"]')).not.toBeNull();
      expect(el.querySelectorAll('app-piece-card')).toHaveLength(10); // the first of two pages
      expect(el.querySelector('mat-paginator')).not.toBeNull();
      expect(el.textContent).toContain('Done');
    });

    describe('importing a file', () => {
      async function memoryPage(lang: 'es' | 'en' = 'en') {
        stubStorage();
        const memory = new InMemoryAnimation({ pollMs: 10 });
        TestBed.configureTestingModule({ providers: [{ provide: MUSIC_MOTION_OPTIONS, useValue: { lang, client: 'dashboard-full', memory: true } }, provideRouter([]), { provide: ANIMATION, useValue: memory }, { provide: IN_MEMORY_ANIMATION, useValue: memory }] });
        const fixture = TestBed.createComponent(PiecesPage);
        fixture.detectChanges();
        const el = fixture.nativeElement as HTMLElement;
        const choose = async (content: string, name = 'dataset.json') => {
          const input = el.querySelector<HTMLInputElement>('[data-testid="import-file"]')!;
          Object.defineProperty(input, 'files', { value: [new File([content], name, { type: 'application/json' })], configurable: true });
          input.dispatchEvent(new Event('change'));
          for (let i = 0; i < 5; i++) {
            await fixture.whenStable();
            fixture.detectChanges();
          }
        };
        return { fixture, el, memory, choose };
      }
      const dataset = (extra: object = {}) => ({
        songs: [{ project: 'mine', trackId: 't', variant: 0, title: 'Mine', seconds: 20, bpm: 100, instrumental: true, lyrics: '' }],
        pieces: [{ id: 'p1', song: { project: 'mine', trackId: 't', variant: 0 }, level: 'simple', style: 'typographic', fps: 30, resolution: '1280x720', state: 'draft' }],
        ...extra,
      });

      it('a valid file is loaded: its pieces appear and the person is told', async () => {
        const { el, choose } = await memoryPage();
        await choose(JSON.stringify(dataset()));
        expect(el.querySelector('[data-testid="import-done"]')).not.toBeNull();
        expect(el.querySelectorAll('app-piece-card')).toHaveLength(1);
        expect(el.textContent).toContain('Mine');
      });

      it('a file with a piece whose song is not in it changes nothing and says which piece and which song', async () => {
        const { el, choose } = await memoryPage();
        await choose(JSON.stringify(dataset({ songs: [] })));
        expect(el.querySelector('[data-testid="import-problems"]')!.textContent).toContain('pieces[0]: the song mine/t/0 is not in songs');
        expect(el.querySelectorAll('app-piece-card')).toHaveLength(0);
        expect(el.querySelector('[data-testid="import-done"]')).toBeNull();
      });

      it('shows the first ten problems and how many more there are', async () => {
        const { el, choose } = await memoryPage();
        await choose(JSON.stringify({ pieces: Array.from({ length: 15 }, () => ({})) }));
        expect(el.querySelectorAll('[data-testid="import-problems"] li')).toHaveLength(10);
        expect(el.querySelector('[data-testid="import-problems"]')!.textContent).toMatch(/and \d+ more/);
      });

      it('a file that is not JSON says it could not be read', async () => {
        const { el, choose } = await memoryPage();
        await choose('this is not json');
        expect(el.querySelector('[data-testid="import-problems"]')!.textContent).toContain('not JSON');
      });

      it('speaks Spanish in Spanish', async () => {
        const { el, choose } = await memoryPage('es');
        expect(el.textContent).toContain('Importar dataset');
        await choose('nope');
        expect(el.querySelector('[data-testid="import-problems"]')!.textContent).toContain('no es un JSON');
        await choose(JSON.stringify({ pieces: [{}] }));
        expect(el.querySelector('[data-testid="import-problems"]')!.textContent).toContain('necesita un id');
      });

      it('is not offered on a server', () => {
        const { el } = create([piece('a')]);
        expect(el.querySelector('[data-testid="import-dataset"]')).toBeNull();
      });
    });

    it('is not offered on a server, and speaks Spanish in Spanish', () => {
      const { el } = create([piece('a')]);
      expect(el.querySelector('[data-testid="load-example"]')).toBeNull();
      TestBed.resetTestingModule();
      stubStorage();
      const memory = new InMemoryAnimation();
      TestBed.configureTestingModule({ providers: [{ provide: MUSIC_MOTION_OPTIONS, useValue: { lang: 'es', client: 'dashboard-full', memory: true } }, provideRouter([]), { provide: ANIMATION, useValue: memory }, { provide: IN_MEMORY_ANIMATION, useValue: memory }] });
      const fixture = TestBed.createComponent(PiecesPage);
      fixture.detectChanges();
      expect((fixture.nativeElement as HTMLElement).textContent).toContain('Cargar ejemplo');
    });
  });

  it('has a New animation button that opens the flow without going through Songs, whether or not there are pieces', async () => {
    const withPieces = create([piece('a')]);
    withPieces.fixture.detectChanges();
    expect(withPieces.el.querySelector('[data-testid="new-animation"]')!.getAttribute('href')).toBe('/new');
    expect(withPieces.el.querySelector('[data-testid="new-animation"]')!.textContent).toContain('New animation');
    TestBed.resetTestingModule();
    const none = create([]);
    none.fixture.detectChanges();
    expect(none.el.querySelector('[data-testid="new-animation"]')).not.toBeNull();
  });
});

describe('PiecesPage, the link to where a piece is edited', () => {
  const one = [{ id: 'p-1', title: 'Song', state: 'done', progress: 100, source: { project: 'p', trackId: 't', variant: 1 }, style: 'typographic', level: 'medium', fps: 30, width: 1280, height: 720, createdAt: 1, estimate: { seconds: 10, frames: 300 }, sizeBytes: 0 }] as unknown as readonly Piece[];

  it('puts Edit on each card, to the address the host gave for that piece, in the dashboard\'s language', () => {
    TestBed.overrideProvider(MUSIC_MOTION_LINKS, { useValue: { pieceEditor: (id: string) => `/animation/motion-edit/pieces/${id}` } });
    const { el } = create(one);
    const link = el.querySelector('[data-testid="edit-in-motion-edit"]')!;
    expect(link.getAttribute('href')).toBe('/animation/motion-edit/pieces/p-1');
    expect(link.textContent).toBe('Edit');
  });

  it('says it in Spanish too', () => {
    TestBed.overrideProvider(MUSIC_MOTION_LINKS, { useValue: { pieceEditor: (id: string) => `/e/${id}` } });
    const { el } = create(one, undefined, 'es');
    expect(el.querySelector('[data-testid="edit-in-motion-edit"]')!.textContent).toBe('Editar');
  });

  it('draws no link when the host gave none, as the standalone dashboard has it', () => {
    const { el } = create(one);
    expect(el.querySelector('[data-testid="edit-in-motion-edit"]')).toBeNull();
  });
});
