import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { LabWindowService } from '@lab/window-ui';
import { ConfirmService } from '@lab/confirm-ui';
import { provideRouter, Router } from '@angular/router';
import { provideLabForms } from '@lab/forms-kit';
import { of, throwError, type Observable } from 'rxjs';

import { AnimationFailure, type AnimationPort } from '@lab/animation-core';
import { ANIMATION } from '../animation/tokens';
import { InMemoryAnimation } from '../animation/in-memory.adapter';
import { ServerAnimation, type AnimationApi } from '../animation/server.adapter';
import { MUSIC_MOTION_OPTIONS } from '../core/options';
import { stubStorage } from '../../testing/memory-storage';
import { assistTestProviders } from '../../testing/assist';
import { LibraryPage } from './library.page';

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>';
const settle = async (fixture: ComponentFixture<unknown>) => {
  for (let i = 0; i < 3; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
  }
  fixture.detectChanges();
};
const get = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const card = (el: HTMLElement, name: string) => get(el, `item-${name}`);

async function open(port: AnimationPort, lang: 'es' | 'en' = 'en', confirm = true) {
  stubStorage();
  TestBed.configureTestingModule({
    providers: [...assistTestProviders(), { provide: MUSIC_MOTION_OPTIONS, useValue: { lang, client: 'dashboard-full' } }, provideRouter([]), provideLabForms({ lang }), { provide: ANIMATION, useValue: port }],
  });
  const dialog = TestBed.inject(LabWindowService);
  vi.spyOn(dialog, 'open').mockImplementation((() => ({ afterClosed: () => of(undefined) })) as never);
  const asked: unknown[] = [];
  vi.spyOn(TestBed.inject(ConfirmService), 'ask').mockImplementation((request) => {
    asked.push(request);
    return Promise.resolve({ confirmed: confirm, option: false });
  });
  const fixture = TestBed.createComponent(LibraryPage);
  await settle(fixture);
  return { fixture, el: fixture.nativeElement as HTMLElement, asked, router: TestBed.inject(Router), dialog: vi.mocked(dialog.open) };
}

const memoryWithOwn = async () => {
  const port = new InMemoryAnimation({ stepMs: 100 });
  await new Promise<void>((resolve) =>
    port
      .addLibraryItem('character', { manifest: { version: 1, name: 'fox', description: 'A fox', width: 400, height: 600, anchor: { x: 0.5, y: 1 }, default_pose: 'idle', default_expression: 'happy', expressions: ['happy'], poses: { idle: 'idle.svg' } }, files: { 'idle.svg': SVG } })
      .subscribe({ complete: resolve }),
  );
  return port;
};

/** The server's answers, as the real one gives them: a list with a `source` for each item and one item read by name. */
class ServerApi {
  removed: string[] = [];
  /** What the paged reads asked for, in order. */
  pages: { path: string; query?: Record<string, unknown> }[] = [];
  /** Characters the server holds: deleting one takes it out of the next read. */
  characters: object[] = [{ name: 'mascot', description: 'A bot', poses: ['idle', 'wave'], expressions: ['happy'], source: 'builtin' }, { version: 1, name: 'fox', description: 'A fox', poses: ['idle'], expressions: ['happy'], source: 'user' }];
  /** The failure the next paged read gives, once. */
  failNext?: Error;
  getPage = ((path: string, options?: { query?: { limit: number; offset: number } & Record<string, unknown> }) => {
    this.pages.push({ path, query: options?.query });
    if (this.failNext) {
      const e = this.failNext;
      this.failNext = undefined;
      return throwError(() => e);
    }
    const { limit = 100, offset = 0 } = options?.query ?? {};
    if (path === '/api/music-motion/library/characters') return of({ items: { characters: this.characters.slice(offset, offset + limit) }, total: this.characters.length });
    if (path === '/api/music-motion/library/backgrounds') return of({ items: { backgrounds: [{ name: 'city', description: 'A city', source: 'builtin' }] }, total: 1 });
    return throwError(() => new Error(`unexpected ${path}`));
  }) as unknown as AnimationApi['getPage'];
  get = ((path: string, options?: { path?: { name?: string } }): Observable<unknown> => {
    if (path === '/api/music-motion/library/characters/{name}') return of({ name: options!.path!.name, width: 10, height: 10, anchor: { x: 0.5, y: 1 }, default_pose: 'idle', default_expression: 'happy', expressions: ['happy'], poses: { idle: SVG }, source: 'user' });
    if (path === '/api/music-motion/library/backgrounds/{name}') return of({ name: options!.path!.name, svg: SVG, source: 'builtin' });
    return throwError(() => new Error(`unexpected ${path}`));
  }) as unknown as AnimationApi['get'];
  delete = ((_p: string, options: { path: { name: string } }) => {
    this.removed.push(options.path.name);
    this.characters = this.characters.filter((c) => (c as { name: string }).name !== options.path.name);
    return of(undefined);
  }) as unknown as AnimationApi['delete'];
  urlOf = (a: string) => a;
}

describe('LibraryPage', () => {
  it('lists the characters and the backgrounds with a picture and whose they are, with Edit and Delete only on the person\'s own', async () => {
    const { el } = await open(await memoryWithOwn());
    expect(get(el, 'section-character')!.querySelector('h2')!.textContent).toContain('Characters');
    expect(get(el, 'section-background')).not.toBeNull();
    const bot = card(el, 'bot')!;
    expect(bot.querySelector('[data-testid="source"]')!.textContent).toContain('Built in');
    expect(bot.querySelector('[data-testid="edit"]')).toBeNull();
    expect(bot.querySelector('[data-testid="remove"]')).toBeNull();
    expect(bot.querySelector('[data-testid="builtin-note"]')).not.toBeNull();
    const fox = card(el, 'fox')!;
    expect(fox.querySelector('[data-testid="source"]')!.textContent).toContain('Yours');
    expect(fox.querySelector('[data-testid="edit"]')).not.toBeNull();
    expect(fox.querySelector('[data-testid="remove"]')).not.toBeNull();
    expect(fox.textContent).toContain('A fox');
    expect(fox.textContent).toContain('1 pose');
    // each card draws its item as a picture (an `<img>` of a data address, never markup)
    const img = fox.querySelector<HTMLImageElement>('[data-testid="picture"]')!;
    expect(img.getAttribute('src')).toMatch(/^data:image\/svg\+xml/);
    expect(el.querySelector('svg')).toBeNull();
  });

  it('says the same with what the server answers', async () => {
    const api = new ServerApi();
    const { el } = await open(new ServerAnimation(api as unknown as AnimationApi));
    expect(card(el, 'mascot')!.querySelector('[data-testid="source"]')!.textContent).toContain('Built in');
    expect(card(el, 'mascot')!.querySelector('[data-testid="remove"]')).toBeNull();
    expect(card(el, 'fox')!.querySelector('[data-testid="remove"]')).not.toBeNull();
    expect(card(el, 'mascot')!.textContent).toContain('2 poses');
    expect(card(el, 'city')!.querySelector('[data-testid="picture"]')).not.toBeNull();
  });

  it('has a way to a new character and a new background', async () => {
    const { el } = await open(await memoryWithOwn());
    expect(get(el, 'new-character')!.getAttribute('href')).toBe('/library/character/new');
    expect(get(el, 'new-background')!.getAttribute('href')).toBe('/library/background/new');
  });

  it('says what the items are for: the Stage editor, and that the program\'s own are read-only', async () => {
    const { el } = await open(await memoryWithOwn());
    expect(get(el, 'used-in')!.textContent).toContain('Stage');
    expect(get(el, 'used-in')!.textContent).toContain('read-only');
  });

  it('has Duplicate on the program\'s items and on the person\'s, and opens the editor of a new one from it', async () => {
    const { el, router } = await open(await memoryWithOwn());
    expect(card(el, 'bot')!.querySelector('[data-testid="duplicate"]')).not.toBeNull();
    expect(card(el, 'fox')!.querySelector('[data-testid="duplicate"]')).not.toBeNull();
    const go = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    card(el, 'bot')!.querySelector<HTMLButtonElement>('[data-testid="duplicate"]')!.click();
    expect(go).toHaveBeenCalledWith(['/library/character/new'], { queryParams: { from: 'bot' } });
  });

  it('has Preview on every card and opens the dialog with the item', async () => {
    const { el, dialog } = await open(await memoryWithOwn());
    expect(card(el, 'bot')!.querySelector('[data-testid="preview"]')).not.toBeNull();
    expect(card(el, 'fox')!.querySelector('[data-testid="preview"]')).not.toBeNull();
    card(el, 'bot')!.querySelector<HTMLButtonElement>('[data-testid="preview"]')!.click();
    expect(dialog.mock.calls.at(-1)![1]).toMatchObject({ data: { kind: 'character', name: 'bot' } });
  });

  it('goes to the editor of the item when Edit is pressed', async () => {
    const { el, router } = await open(await memoryWithOwn());
    const go = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    card(el, 'fox')!.querySelector<HTMLButtonElement>('[data-testid="edit"]')!.click();
    expect(go).toHaveBeenCalledWith(['/library/character/fox']);
  });

  it('asks before deleting, deletes through the port and takes the card out', async () => {
    const api = new ServerApi();
    const { fixture, el, asked } = await open(new ServerAnimation(api as unknown as AnimationApi));
    card(el, 'fox')!.querySelector<HTMLButtonElement>('[data-testid="remove"]')!.click();
    await settle(fixture);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatchObject({ question: expect.stringContaining('fox') });
    expect(api.removed).toEqual(['fox']);
    expect(card(el, 'fox')).toBeNull();
    expect(card(el, 'mascot')).not.toBeNull();
  });

  it('keeps the item when the question is cancelled', async () => {
    const api = new ServerApi();
    const { fixture, el } = await open(new ServerAnimation(api as unknown as AnimationApi), 'en', false);
    card(el, 'fox')!.querySelector<HTMLButtonElement>('[data-testid="remove"]')!.click();
    await settle(fixture);
    expect(api.removed).toEqual([]);
    expect(card(el, 'fox')).not.toBeNull();
  });

  it('shows the server\'s refusal to delete in its words and keeps the card', async () => {
    const port = await memoryWithOwn();
    vi.spyOn(port, 'removeLibraryItem').mockReturnValue(throwError(() => new AnimationFailure('refused', 'the character "fox" is in use')));
    const { fixture, el } = await open(port);
    card(el, 'fox')!.querySelector<HTMLButtonElement>('[data-testid="remove"]')!.click();
    await settle(fixture);
    expect(get(el, 'refused')!.textContent).toContain('is in use');
    expect(card(el, 'fox')).not.toBeNull();
  });

  it('says a library that could not be read, with the server\'s reason, and not a spinner for ever', async () => {
    const port = new InMemoryAnimation();
    vi.spyOn(port, 'libraryPage').mockReturnValue(throwError(() => new AnimationFailure('missing', 'no such route')));
    const { el } = await open(port);
    expect(get(el, 'load-failed-character')!.textContent).toContain('could not be read');
    expect(get(el, 'load-failed-character')!.textContent).toContain('no such route');
    expect(el.querySelector('app-list-loading')).toBeNull();
  });

  it('asks the server for one page of each kind, with the size the list remembers', async () => {
    const api = new ServerApi();
    await open(new ServerAnimation(api as unknown as AnimationApi));
    expect(api.pages).toEqual([
      { path: '/api/music-motion/library/characters', query: { limit: 10, offset: 0 } },
      { path: '/api/music-motion/library/backgrounds', query: { limit: 10, offset: 0 } },
    ]);
  });

  it('reads the next page when the person asks for it, and counts the whole list', async () => {
    const api = new ServerApi();
    api.characters = Array.from({ length: 23 }, (_, i) => ({ name: `c${String(i).padStart(2, '0')}`, description: `Character ${i}`, poses: ['idle'], expressions: ['happy'], source: 'user' }));
    const { fixture, el } = await open(new ServerAnimation(api as unknown as AnimationApi));
    expect(el.querySelectorAll('[data-testid="section-character"] app-library-card')).toHaveLength(10);
    expect(get(el, 'section-character')!.querySelector('.mat-mdc-paginator-range-label')!.textContent).toContain('1 – 10 of 23');
    get(el, 'section-character')!.querySelector<HTMLButtonElement>('.mat-mdc-paginator-navigation-next')!.click();
    await settle(fixture);
    expect(api.pages.filter((p) => p.path.endsWith('characters')).at(-1)!.query).toEqual({ limit: 10, offset: 10 });
    expect(card(el, 'c10')).not.toBeNull();
    expect(card(el, 'c00')).toBeNull();
  });

  it('reads the page again after a deletion', async () => {
    const api = new ServerApi();
    const { fixture, el } = await open(new ServerAnimation(api as unknown as AnimationApi));
    const before = api.pages.filter((p) => p.path.endsWith('characters')).length;
    card(el, 'fox')!.querySelector<HTMLButtonElement>('[data-testid="remove"]')!.click();
    await settle(fixture);
    expect(api.pages.filter((p) => p.path.endsWith('characters'))).toHaveLength(before + 1);
    expect(card(el, 'fox')).toBeNull();
  });

  it('keeps the page and offers Try again when a read fails, and reads the same page again', async () => {
    const api = new ServerApi();
    const { fixture, el } = await open(new ServerAnimation(api as unknown as AnimationApi));
    expect(card(el, 'fox')).not.toBeNull();
    api.failNext = new Error('down');
    card(el, 'fox')!.querySelector<HTMLButtonElement>('[data-testid="remove"]')!.click();
    await settle(fixture);
    expect(get(el, 'load-failed-character')).not.toBeNull();
    expect(card(el, 'mascot')).not.toBeNull();
    get(el, 'retry-character')!.click();
    await settle(fixture);
    expect(get(el, 'load-failed-character')).toBeNull();
  });

  it('speaks Spanish', async () => {
    const { el } = await open(await memoryWithOwn(), 'es');
    expect(get(el, 'section-character')!.querySelector('h2')!.textContent).toContain('Personajes');
    expect(card(el, 'bot')!.textContent).toContain('Del programa');
    expect(card(el, 'fox')!.textContent).toContain('Tuyo');
  });
});
