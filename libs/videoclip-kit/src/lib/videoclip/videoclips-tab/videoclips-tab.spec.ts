import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { answerConfirm, confirmIsOpen } from '@lab/confirm-ui/testing';
import { provideLabForms } from '@lab/forms-kit';
import { firstValueFrom, of, throwError } from 'rxjs';

import { InMemoryVideoclip } from '../../port/in-memory.adapter';
import type { SongVideoclip, VideoclipsQuery } from '../../port/model';
import { VideoclipFailed } from '../../port/port';
import { VIDEOCLIP } from '../../port/tokens';
import { provideVideoclip } from '../../provide-videoclip';
import { VideoclipPage } from '../videoclip.page';
import { VideoclipStore } from '../videoclip.store';

const SONG = { project: 'lluvia', track: 'lluvia-1', variant: 0 };
const q = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const qa = (el: HTMLElement, id: string) => [...el.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
  for (let i = 0; i < 3; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
    await wait(0);
  }
  fixture.detectChanges();
}

async function open(options: { port?: InMemoryVideoclip; pieceLink?: boolean; tab?: boolean } = {}) {
  const port = options.port ?? new InMemoryVideoclip();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideLabForms(),
      provideVideoclip({ lang: 'en', memory: true, ...(options.pieceLink ? { pieceLink: (id: string) => ['/pieces', id] } : {}) }),
      { provide: VIDEOCLIP, useValue: port },
    ],
  });
  const fixture = TestBed.createComponent(VideoclipPage);
  for (const [k, v] of Object.entries({ project: SONG.project, track: SONG.track, variant: String(SONG.variant) })) fixture.componentRef.setInput(k, v);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  if (options.tab !== false) {
    q(el, 'tab-videoclips')!.click();
    await settle(fixture);
  }
  return { fixture, el, port };
}

const piece = (id: string, extra: Partial<SongVideoclip> = {}): SongVideoclip => ({ id, title: `Piece ${id}`, state: 'done', progress: 100, createdAt: Date.UTC(2026, 11, 1), ...extra });

/** A port that answers the list from an array, and records what was asked. */
function listing(items: SongVideoclip[]) {
  const port = new InMemoryVideoclip();
  const asked: VideoclipsQuery[] = [];
  const deleted: string[] = [];
  port.videoclips = (_song, query) => {
    asked.push(query);
    const text = (query.q ?? '').toLowerCase();
    const mine = items.filter((p) => p.title.toLowerCase().includes(text) && (!query.state || query.state.split(',').includes(p.state)));
    return of({ items: mine.slice(query.offset, query.offset + query.limit), total: mine.length });
  };
  port.videoclipCounts = (_song, q) => {
    const mine = items.filter((p) => p.title.toLowerCase().includes((q ?? '').toLowerCase()));
    const counts = { draft: 0, queued: 0, running: 0, done: 0, failed: 0, total: mine.length };
    for (const p of mine) counts[p.state] += 1;
    return of(counts);
  };
  port.deleteVideoclip = (id) => {
    deleted.push(id);
    items.splice(items.findIndex((p) => p.id === id), 1);
    return of(undefined);
  };
  return { port, asked, deleted, items };
}

describe('the tabs of the page of a song', () => {
  it('opens on Generation, leaves the steps in place (hidden) when the list opens, and comes back to them as they were', async () => {
    const { el, fixture } = await open({ tab: false });
    expect(q(el, 'tab-generation')?.getAttribute('aria-selected')).toBe('true');
    expect(q(el, 'panel-videoclips')?.hidden).toBe(true);
    expect(q(el, 'videoclips-tab')).toBeNull();
    const chop = q(el, 'chop-step');
    expect(chop).toBeTruthy();
    q(el, 'tab-videoclips')!.click();
    await settle(fixture);
    expect(q(el, 'tab-videoclips')?.getAttribute('aria-selected')).toBe('true');
    expect(q(el, 'panel-generation')?.hidden).toBe(true);
    expect(q(el, 'panel-videoclips')?.hidden).toBe(false);
    expect(q(el, 'videoclips-tab')).toBeTruthy();
    expect(q(el, 'chop-step')).toBe(chop);
    q(el, 'tab-generation')!.click();
    await settle(fixture);
    expect(q(el, 'panel-generation')?.hidden).toBe(false);
    expect(q(el, 'chop-step')).toBe(chop);
  });

  it('moves between the tabs with the arrow keys, and only the open tab is in the tab order', async () => {
    const { el, fixture } = await open({ tab: false });
    expect(q(el, 'tab-generation')?.getAttribute('tabindex')).toBe('0');
    expect(q(el, 'tab-videoclips')?.getAttribute('tabindex')).toBe('-1');
    q(el, 'tab-generation')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await settle(fixture);
    expect(q(el, 'tab-videoclips')?.getAttribute('aria-selected')).toBe('true');
    q(el, 'tab-videoclips')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await settle(fixture);
    expect(q(el, 'tab-generation')?.getAttribute('aria-selected')).toBe('true');
  });
});

describe('the videoclips of the song', () => {
  it('lists the pieces of the song with title, state and size, and has no Open without a link of the host', async () => {
    const { port } = listing([piece('a', { sizeBytes: 2_500_000, video: '/api/projects/a/artifacts/out/a.mp4' })]);
    const { el } = await open({ port });
    expect(qa(el, 'clip-delete')).toHaveLength(1);
    expect(el.textContent).toContain('Piece a');
    expect(q(el, 'clip-state')?.textContent?.trim()).toBe('Done');
    expect(el.textContent).toContain('2.5 MB');
    expect(q(el, 'clip-video')?.getAttribute('href')).toContain('/api/projects/a/artifacts/out/a.mp4');
    expect(q(el, 'clip-open')).toBeNull();
  });

  it('opens a piece in the host when the host has a page for it', async () => {
    const { port } = listing([piece('a')]);
    const { el } = await open({ port, pieceLink: true });
    expect(q(el, 'clip-open')?.getAttribute('href')).toBe('/pieces/a');
  });

  it('says there is none yet and offers to make one, then makes another and lists it first', async () => {
    const port = new InMemoryVideoclip();
    await firstValueFrom(port.videoclips(SONG, { limit: 1, offset: 0 }));
    await firstValueFrom(port.deleteVideoclip('demo-piece'));
    const { el, fixture } = await open({ port });
    expect(q(el, 'clips-empty')).toBeTruthy();
    q(el, 'clips-make')!.click();
    await settle(fixture);
    expect(q(el, 'clips-empty')).toBeNull();
    expect(qa(el, 'clip-delete')).toHaveLength(1);
    expect((await firstValueFrom(port.videoclips(SONG, { limit: 10, offset: 0 }))).total).toBe(1);
  });

  it('searches the title on the server once the typing stops, and says nothing matches', async () => {
    const { port, asked } = listing([piece('a'), piece('b')]);
    const { el, fixture } = await open({ port });
    const search = q(el, 'clips-search') as HTMLInputElement;
    search.value = 'zzz';
    search.dispatchEvent(new Event('input'));
    await wait(450);
    await settle(fixture);
    expect(asked.at(-1)).toMatchObject({ q: 'zzz', offset: 0 });
    expect(q(el, 'clips-none')).toBeTruthy();
    expect(q(el, 'clips-search')).toBeTruthy();
  });

  it('sorts by title on the server', async () => {
    const { port, asked } = listing([piece('a')]);
    const { el, fixture } = await open({ port });
    const sort = q(el, 'clips-sort') as HTMLSelectElement;
    sort.value = 'title';
    sort.dispatchEvent(new Event('change'));
    await settle(fixture);
    expect(asked.at(-1)).toMatchObject({ sort: 'title' });
  });

  it('keeps the page and says why when a read fails, and reads again on Try again', async () => {
    const { port } = listing([piece('a')]);
    const { el, fixture } = await open({ port });
    const read = port.videoclips;
    port.videoclips = () => throwError(() => new VideoclipFailed('unreachable', 0, 'no answer from the server'));
    q(el, 'clips-search')!.dispatchEvent(new Event('input'));
    (q(el, 'clips-search') as HTMLInputElement).value = 'x';
    q(el, 'clips-search')!.dispatchEvent(new Event('input'));
    await wait(450);
    await settle(fixture);
    expect(q(el, 'clips-read-failed')?.textContent).toContain('no answer from the server');
    port.videoclips = read;
    q(el, 'clips-retry')!.click();
    await settle(fixture);
    expect(q(el, 'clips-read-failed')).toBeNull();
  });

  it('draws a chip per state with its count, and asks the server for the pieces of the state chosen', async () => {
    const { port, asked } = listing([piece('a'), piece('b', { state: 'failed' }), piece('c')]);
    const { el, fixture } = await open({ port });
    expect(qa(el, 'clips-states')[0].textContent?.replace(/\s+/g, ' ').trim()).toBe('All 3 Done 2 Failed 1');
    q(el, 'clips-state-failed')!.click();
    await settle(fixture);
    expect(asked.at(-1)).toMatchObject({ state: 'failed', offset: 0 });
    expect(qa(el, 'clip-delete')).toHaveLength(1);
    expect(q(el, 'clips-state-failed')?.getAttribute('aria-pressed')).toBe('true');
    q(el, 'clips-state-all')!.click();
    await settle(fixture);
    expect(asked.at(-1)?.state).toBeUndefined();
    expect(qa(el, 'clip-delete')).toHaveLength(3);
  });

  describe('delete', () => {
    it('asks first, names the piece, and deletes only on yes', async () => {
      const { port, deleted } = listing([piece('a'), piece('b')]);
      const { el, fixture } = await open({ port });
      qa(el, 'clip-delete')[0].click();
      await answerConfirm('no');
      await settle(fixture);
      expect(deleted).toEqual([]);
      expect(qa(el, 'clip-delete')).toHaveLength(2);
      qa(el, 'clip-delete')[0].click();
      expect(document.body.textContent).toContain('Piece a');
      await answerConfirm('yes');
      await settle(fixture);
      expect(deleted).toEqual(['a']);
      expect(qa(el, 'clip-delete')).toHaveLength(1);
    });

    it('says a piece being drawn will be cancelled', async () => {
      const { port } = listing([piece('a', { state: 'running', progress: 40 })]);
      const { el } = await open({ port });
      expect(q(el, 'clip-progress')?.textContent).toContain('40%');
      qa(el, 'clip-delete')[0].click();
      await wait(20);
      expect(document.body.textContent).toContain('It is being generated; it will be cancelled.');
      await answerConfirm('no');
      expect(confirmIsOpen()).toBe(false);
    });

    it('shows the server words in the row when the delete is refused, and keeps the piece', async () => {
      const { port } = listing([piece('a')]);
      port.deleteVideoclip = () => throwError(() => new VideoclipFailed('busy', 409, 'the run did not stop in time; try again'));
      const { el, fixture } = await open({ port });
      qa(el, 'clip-delete')[0].click();
      await answerConfirm('yes');
      await settle(fixture);
      expect(q(el, 'clip-refusal')?.textContent).toContain('the run did not stop in time; try again');
      expect(qa(el, 'clip-delete')).toHaveLength(1);
    });

    it('goes back a page when the last piece of the last page is deleted', async () => {
      const { port, asked } = listing(Array.from({ length: 11 }, (_, i) => piece(String(i).padStart(2, '0'))));
      const { el, fixture } = await open({ port });
      const next = el.querySelector<HTMLButtonElement>('button.mat-mdc-paginator-navigation-next');
      next!.click();
      await settle(fixture);
      expect(asked.at(-1)).toMatchObject({ offset: 10 });
      qa(el, 'clip-delete')[0].click();
      await answerConfirm('yes');
      await settle(fixture);
      expect(asked.at(-1)).toMatchObject({ offset: 0 });
    });
  });

  it('lists the projects made from the song with a tag, opens one in Render and deletes one after asking', async () => {
    const port = new InMemoryVideoclip();
    await firstValueFrom(port.chop(SONG, {}));
    await firstValueFrom(port.writeTreatment(SONG, '', {}));
    await firstValueFrom(port.project(SONG, { id: 'my-clip', yaml: 'x' }, false));
    TestBed.resetTestingModule();
    const { fixture, el } = await open({ port });
    const rows = qa(el, 'song-project');
    expect(rows.length).toBe(1);
    expect(rows[0].textContent).toContain('my-clip');
    expect(q(rows[0], 'song-project-tag')?.textContent).toContain('Project');
    expect(q(rows[0], 'song-project-scenes')?.textContent).toMatch(/\d+ scenes?/);
    // Delete asks first, and the song stays.
    q(rows[0], 'song-project-delete')!.click();
    await answerConfirm('no');
    await settle(fixture);
    expect(qa(el, 'song-project').length).toBe(1);
    q(qa(el, 'song-project')[0], 'song-project-delete')!.click();
    await answerConfirm('yes');
    await settle(fixture);
    expect(qa(el, 'song-project').length).toBe(0);
    expect(q(el, 'song-projects-empty')?.textContent).toContain('No project has been made');
  });

  it('opens a project of the list in the Render step, which is in the other tab', async () => {
    const port = new InMemoryVideoclip();
    await firstValueFrom(port.chop(SONG, {}));
    await firstValueFrom(port.writeTreatment(SONG, '', {}));
    await firstValueFrom(port.project(SONG, { id: 'my-clip', yaml: 'x' }, false));
    TestBed.resetTestingModule();
    const { fixture, el } = await open({ port });
    q(qa(el, 'song-project')[0], 'song-project-render')!.click();
    await settle(fixture);
    await wait(50);
    await settle(fixture);
    expect(q(el, 'tab-generation')?.getAttribute('aria-selected')).toBe('true');
    expect(q(el, 'render-step')).not.toBeNull();
    expect((el.querySelector('[data-testid="render-step"] input[type="text"]') as HTMLInputElement).value).toBe('my-clip');
  });

  it('links a video project that was made before the song was kept, and lists it', async () => {
    const port = new InMemoryVideoclip();
    const other = { project: 'lluvia', track: 'otra', variant: 0 };
    await firstValueFrom(port.chop(other, {}));
    await firstValueFrom(port.writeTreatment(other, '', {}));
    await firstValueFrom(port.project(other, { id: 'old-clip', yaml: 'x' }, false));
    // A project made before the server kept the song has none: it is taken out of what the memory remembers.
    (port as unknown as { madeFrom: Map<string, unknown> }).madeFrom.delete('old-clip');
    TestBed.resetTestingModule();
    const { fixture, el } = await open({ port });
    expect(qa(el, 'song-project').length).toBe(0);
    const select = q(el, 'song-projects-candidate') as HTMLSelectElement;
    expect([...select.options].map((o) => o.value)).toContain('old-clip');
    expect((q(el, 'song-projects-link-go') as HTMLButtonElement).disabled).toBe(true);
    select.value = 'old-clip';
    select.dispatchEvent(new Event('change'));
    await settle(fixture);
    q(el, 'song-projects-link-go')!.click();
    await settle(fixture);
    await wait(50);
    await settle(fixture);
    expect(qa(el, 'song-project').map((r) => r.dataset['project'])).toEqual(['old-clip']);
  });

  it('tags, in the list of bases, a video project that has the story of a film, and still offers it', async () => {
    const port = new InMemoryVideoclip();
    port.candidateProjects = () => of([{ id: 'plain', name: 'plain', sceneCount: 1 }, { id: 'film', name: 'film', sceneCount: 4, kind: 'story' }]);
    TestBed.resetTestingModule();
    const { el } = await open({ port });
    const options = [...(q(el, 'song-projects-candidate') as HTMLSelectElement).options].filter((o) => o.value);
    expect(options.map((o) => o.value)).toEqual(['plain', 'film']);
    expect(options[0].textContent).not.toMatch(/Story|Historia/);
    expect(options[1].textContent).toMatch(/Story|Historia/);
  });

  it('keeps listing the projects of the song after it is started from zero (the chop goes, the projects stay)', async () => {
    const port = new InMemoryVideoclip();
    await firstValueFrom(port.chop(SONG, {}));
    await firstValueFrom(port.writeTreatment(SONG, '', {}));
    await firstValueFrom(port.project(SONG, { id: 'my-clip', yaml: 'x' }, false));
    TestBed.resetTestingModule();
    const { fixture, el } = await open({ port });
    expect(qa(el, 'song-project').length).toBe(1);
    fixture.debugElement.injector.get(VideoclipStore).startOver();
    await settle(fixture);
    await wait(50);
    await settle(fixture);
    expect(qa(el, 'song-project').map((r) => r.dataset['project'])).toEqual(['my-clip']);
  });

  it('shows a shortcut to the projects already made when the song has its chop and no treatment, and opens one in Render', async () => {
    const port = new InMemoryVideoclip();
    await firstValueFrom(port.chop(SONG, {}));
    await firstValueFrom(port.writeTreatment(SONG, '', {}));
    await firstValueFrom(port.project(SONG, { id: 'my-clip', yaml: 'x' }, false));
    TestBed.resetTestingModule();
    const { fixture, el } = await open({ port, tab: false });
    // With the treatment written there is no shortcut: the steps lead on.
    expect(q(el, 'videoclip-shortcut')).toBeNull();
    fixture.debugElement.injector.get(VideoclipStore).startOver();
    await settle(fixture);
    await wait(50);
    await settle(fixture);
    // The chop is gone; cut again: the song has a chop and no treatment.
    await firstValueFrom(port.chop(SONG, {}));
    fixture.debugElement.injector.get(VideoclipStore).reload();
    await settle(fixture);
    await wait(50);
    await settle(fixture);
    const open_ = q(el, 'videoclip-shortcut-open')!;
    expect(open_.textContent).toContain('Open my-clip in Render');
    open_.click();
    await settle(fixture);
    await wait(50);
    await settle(fixture);
    expect(q(el, 'render-step')).not.toBeNull();
  });
});
