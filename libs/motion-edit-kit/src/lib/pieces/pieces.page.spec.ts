import { TestBed } from '@angular/core/testing';
import { MOTION_EDIT_OPTIONS } from '../core/options';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom, of, throwError } from 'rxjs';
import { AnimationFailure, type Piece } from '@lab/animation-core';
import { ANIMATION, IN_MEMORY_ANIMATION, InMemoryAnimation } from '@lab/music-motion';

import { PiecesPage } from './pieces.page';

function stubStorage(lang = 'en'): void {
  const data = new Map<string, string>([['dashboard-full.lang', lang]]);
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) });
}

const piece = (id: string, createdAt: number, extra: Partial<Piece> = {}): Piece => ({
  id,
  title: `Song ${id}`,
  state: 'done',
  progress: 100,
  source: { project: 'p', trackId: 't', variant: 1 },
  style: 'typographic',
  level: 'medium',
  fps: 30,
  width: 1280,
  height: 720,
  createdAt,
  estimate: { seconds: 10, frames: 300 },
  sizeBytes: 0,
  ...extra,
});

type Asked = { limit: number; offset: number; q?: string; state?: string };

/** The page, with a server behind it that holds `list` newest first and cuts and searches the way the contract says. */
function setup(list: readonly Piece[] | 'memory', lang = 'en') {
  stubStorage(lang);
  sessionStorage.clear();
  const memory = list === 'memory' ? new InMemoryAnimation({ stepMs: 100, pollMs: 10 }) : null;
  let all = list === 'memory' ? [] : [...list].sort((a, b) => b.createdAt - a.createdAt);
  const asked: Asked[] = [];
  let fail: unknown = null;
  const piecesPage = (query: Asked) => {
    asked.push({ limit: query.limit, offset: query.offset, ...(query.q ? { q: query.q } : {}), ...(query.state ? { state: query.state } : {}) });
    if (fail) return throwError(() => fail);
    const found = (query.q ? all.filter((p) => p.title.toLowerCase().includes(query.q!.toLowerCase())) : all).filter((p) => !query.state || query.state.split(',').includes(p.state));
    return of({ items: found.slice(query.offset, query.offset + query.limit), total: found.length });
  };
  const piecesCounts = (query: { q?: string }) => {
    const found = query.q ? all.filter((p) => p.title.toLowerCase().includes(query.q!.toLowerCase())) : all;
    const counts = { draft: 0, queued: 0, running: 0, done: 0, failed: 0, total: found.length };
    for (const p of found) counts[p.state] += 1;
    return of(counts);
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: MOTION_EDIT_OPTIONS, useValue: { lang } },
      provideRouter([]),
      { provide: ANIMATION, useValue: memory ?? { piecesPage, piecesCounts } },
      { provide: IN_MEMORY_ANIMATION, useValue: memory },
    ],
  });
  const fixture = TestBed.createComponent(PiecesPage);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, memory, asked, setPieces: (l: readonly Piece[]) => (all = [...l].sort((a, b) => b.createdAt - a.createdAt)), failWith: (e: unknown) => (fail = e) };
}

describe('PiecesPage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lists the pieces newest first, with title, song, state and format', () => {
    const { el } = setup([piece('old', 1), piece('new', 5, { state: 'failed' }), piece('mid', 3)]);
    const titles = Array.from(el.querySelectorAll('app-piece-row h2')).map((h) => h.textContent);
    expect(titles).toEqual(['Song new', 'Song mid', 'Song old']);
    const first = el.querySelector('app-piece-row')!;
    expect(first.textContent).toContain('p · t · v1');
    expect(first.textContent).toContain('1280×720 · 30 fps');
    expect(first.querySelector('[data-testid="state"]')!.textContent).toBe('Failed');
  });

  it('marks a piece for adults as the server says it, and no other', () => {
    const { el } = setup([piece('plain', 1), piece('adult', 2, { adult: true })]);
    const rows = Array.from(el.querySelectorAll('app-piece-row'));
    expect(rows.map((r) => !!r.querySelector('[data-testid="adult"]'))).toEqual([true, false]);
    expect(rows[0].querySelector('[data-testid="adult"]')!.textContent).toBe('+18');
    expect(rows[0].querySelector('[data-testid="adult"]')!.getAttribute('title')).toBe('Piece for adults');
  });

  it('shows the progress of a piece that is being drawn', () => {
    const { el } = setup([piece('a', 1, { state: 'running', progress: 42 })]);
    expect(el.querySelector('[data-testid="state"]')!.textContent).toBe('Drawing 42%');
    expect(el.querySelector('[role="progressbar"]')!.getAttribute('aria-valuenow')).toBe('42');
  });

  it('opens a piece in the editor', async () => {
    const { el, fixture } = setup([piece('abc', 1)]);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    (el.querySelector('.open') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(navigate).toHaveBeenCalledWith(['/pieces', 'abc']);
  });

  it('asks the server for one page at a time and for the next when the person goes on', () => {
    const many = Array.from({ length: 30 }, (_, i) => piece(`p${i}`, i));
    const { el, fixture, asked } = setup(many);
    expect(asked).toEqual([{ limit: 10, offset: 0 }]);
    expect(el.querySelectorAll('app-piece-row')).toHaveLength(10);
    expect(el.querySelector('mat-paginator')!.textContent).toContain('1 – 10 of 30');
    el.querySelector<HTMLButtonElement>('button.mat-mdc-paginator-navigation-next')!.click();
    fixture.detectChanges();
    expect(asked.at(-1)).toEqual({ limit: 10, offset: 10 });
    expect(el.querySelector('app-piece-row h2')!.textContent).toBe('Song p19');
  });

  it('sends the search once, from the first page, and says when nothing matches', () => {
    vi.useFakeTimers();
    try {
      const many = Array.from({ length: 30 }, (_, i) => piece(`p${i}`, i));
      const { el, fixture, asked } = setup(many);
      el.querySelector<HTMLButtonElement>('button.mat-mdc-paginator-navigation-next')!.click();
      fixture.detectChanges();
      asked.length = 0;
      const box = el.querySelector<HTMLInputElement>('[data-testid="filter-search"]')!;
      for (const text of ['p', 'p2', 'p21']) {
        box.value = text;
        box.dispatchEvent(new Event('input'));
      }
      expect(asked).toHaveLength(0);
      vi.advanceTimersByTime(300);
      fixture.detectChanges();
      expect(asked).toEqual([{ limit: 10, offset: 0, q: 'p21' }]);
      expect(el.querySelectorAll('app-piece-row')).toHaveLength(1);
      box.value = 'zzz';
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

  it('reads the page again while a piece on it is being drawn, and stops when none is', () => {
    vi.useFakeTimers();
    try {
      const { el, fixture, asked, setPieces } = setup([piece('a', 1, { state: 'running', progress: 20 })]);
      expect(el.querySelector('[role="progressbar"]')!.getAttribute('aria-valuenow')).toBe('20');
      setPieces([piece('a', 1, { state: 'running', progress: 70 })]);
      vi.advanceTimersByTime(1500);
      fixture.detectChanges();
      expect(el.querySelector('[role="progressbar"]')!.getAttribute('aria-valuenow')).toBe('70');
      setPieces([piece('a', 1)]);
      vi.advanceTimersByTime(1500);
      fixture.detectChanges();
      expect(el.querySelector('[data-testid="state"]')!.textContent).toBe('Ready');
      const reads = asked.length;
      vi.advanceTimersByTime(10_000);
      expect(asked).toHaveLength(reads);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the page and offers to try again when a read fails, and a first read that failed is not "no pieces"', () => {
    const { el, fixture, asked, failWith } = setup([piece('a', 1), piece('b', 2)]);
    failWith(new AnimationFailure('unavailable', 'the server did not answer'));
    (fixture.componentInstance as unknown as { pager: { reload(): void } }).pager.reload();
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="load-failed"]')!.textContent).toContain('the server did not answer');
    expect(el.querySelectorAll('app-piece-row')).toHaveLength(2);
    failWith(null);
    const reads = asked.length;
    el.querySelector<HTMLButtonElement>('[data-testid="retry"]')!.click();
    fixture.detectChanges();
    expect(asked.length).toBe(reads + 1);
    expect(el.querySelector('[data-testid="load-failed"]')).toBeNull();

    TestBed.resetTestingModule();
    const first = setup([]);
    first.failWith(new AnimationFailure('unavailable', 'no server'));
    (first.fixture.componentInstance as unknown as { pager: { reload(): void } }).pager.reload();
    first.fixture.detectChanges();
    expect(first.el.querySelector('[data-testid="load-failed"]')).not.toBeNull();
    expect(first.el.querySelector('[data-testid="empty"]')).toBeNull();
  });

  it('says there are no pieces', () => {
    const { el } = setup([]);
    expect(el.querySelector('[data-testid="empty"]')!.textContent).toContain('The server has no pieces.');
    expect(el.querySelector('[data-testid="load-example"]')).toBeNull();
  });

  it('shows Load example only in memory mode, and loading it fills the list', async () => {
    const { el, fixture, memory } = setup('memory');
    expect(el.querySelector('[data-testid="empty"]')).not.toBeNull();
    (el.querySelector('[data-testid="load-example"]') as HTMLButtonElement).click();
    await firstValueFrom(memory!.pieces());
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelectorAll('app-piece-row').length).toBeGreaterThan(0);
    expect(el.querySelector('.done')!.textContent).toContain('Example loaded.');
  });

  it('shows the date of a piece in Spanish too, which Angular\'s date pipe has no data for', () => {
    const { el } = setup([piece('a', Date.UTC(2026, 10, 9, 12, 30))], 'es');
    expect(el.querySelector('app-piece-row')!.textContent).toContain('Creada:');
    expect(el.querySelector('app-piece-row')!.textContent).toMatch(/9\/11\/26|09\/11\/2026/);
  });

  it('says its words in Spanish', () => {
    const { el } = setup([], 'es');
    expect(el.querySelector('h1')!.textContent).toBe('Piezas');
    expect(el.textContent).toContain('El servidor no tiene piezas.');
  });

  it('opens and closes the import panel from a button', () => {
    const { fixture, el } = setup([piece('a', 1)]);
    expect(el.querySelector('app-import-dataset')).toBeNull();
    (el.querySelector('[data-testid="import-toggle"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('app-import-dataset')).not.toBeNull();
    (el.querySelector('[data-testid="import-toggle"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('app-import-dataset')).toBeNull();
  });

  it('draws a chip per state the server counted, and asks for the pieces of that state when one is chosen', () => {
    const base = { source: { project: 'p', trackId: 't', variant: 0 }, style: 'typographic', level: 'simple', fps: 30, width: 1, height: 1, estimate: { seconds: 1, frames: 1 }, sizeBytes: 0, progress: 0 };
    const mk = (id: string, state: string) => ({ ...base, id, title: `Song ${id}`, state, createdAt: 1 }) as never;
    const { el, fixture, asked } = setup([mk('a', 'done'), mk('b', 'failed'), mk('c', 'done')]);
    expect([...el.querySelectorAll('[data-testid="list-filter"] .chip')].map((c) => c.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['All 3', 'Ready 2', 'Failed 1']);
    el.querySelector<HTMLButtonElement>('[data-testid="filter-failed"]')!.click();
    fixture.detectChanges();
    expect(asked.at(-1)).toMatchObject({ state: 'failed', offset: 0 });
  });
});
