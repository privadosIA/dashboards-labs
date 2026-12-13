import type { components } from '@lab/api-client';
import { firstValueFrom, of } from 'rxjs';

import { InMemoryVideoHistory } from './in-memory.history';
import { ServerVideoHistory, type VideoHistoryApi } from './server.history';
import type { VideoEdit } from '../video-edit/model';
import { DEFAULT_SETTINGS, type Generation } from '../video/model';

type Gen = components['schemas']['Generation'];
type Edit = components['schemas']['VideoEdit'];

const gen = { id: 'g1', state: 'done', progress: 100, request: { prompt: 'a fox' }, created_at: '2026-12-10T10:00:00Z', kind: 'generation' } as unknown as Gen & { kind: 'generation' };
const edit = { id: 'e1', tool: 'scale', request: { tool: 'scale', settings: { factor: 2 } }, state: 'done', progress: 100, created_at: '2026-12-10T11:00:00Z', kind: 'video_edit' } as unknown as Edit & { kind: 'video_edit' };

function api() {
  const calls: { path: string; options: unknown }[] = [];
  const stub = {
    getPage: (path: string, options: unknown) => {
      calls.push({ path, options });
      return of({ items: [edit, gen], total: 12 });
    },
    urlOf: (a: string) => `http://server${a}`,
  } as unknown as VideoHistoryApi;
  return { stub, calls };
}

describe('ServerVideoHistory', () => {
  it('reads one page of the history of this dashboard, and tells each record by its kind', async () => {
    const { stub, calls } = api();
    const page = await firstValueFrom(new ServerVideoHistory(stub, { client: 'dashboard-full' }).page({ limit: 5, offset: 10, q: 'fox', kind: 'generation' }));
    expect(calls[0]).toEqual({ path: '/api/video/history', options: { query: { limit: 5, offset: 10, q: 'fox', kind: 'generation', client: 'dashboard-full' } } });
    expect(page.total).toBe(12);
    expect(page.items.map((i) => [i.kind, i.id])).toEqual([['edit', 'e1'], ['generation', 'g1']]);
  });

  it('leaves the client out when the host shows what every dashboard made, and the search and kind when there are none', async () => {
    const { stub, calls } = api();
    await firstValueFrom(new ServerVideoHistory(stub, { client: 'dashboard-full', allClients: true }).page({ limit: 5, offset: 0 }));
    expect(calls[0].options).toEqual({ query: { limit: 5, offset: 0 } });
  });
});

describe('InMemoryVideoHistory', () => {
  const generation = (id: string, prompt: string, createdAt: string): Generation => ({ id, settings: { ...DEFAULT_SETTINGS, prompt }, state: 'done', progress: 100, createdAt });
  const anEdit = (id: string, createdAt: string): VideoEdit => ({ id, tool: 'scale', settings: { factor: 2 }, state: 'done', progress: 100, createdAt });
  const history = new InMemoryVideoHistory(
    { list: () => of([generation('g2', 'a fox in the snow', '2026-12-10T12:00:00Z'), generation('g1', 'a boat', '2026-12-10T10:00:00Z')]) } as never,
    { list: () => of([anEdit('e1', '2026-12-10T11:00:00Z')]) } as never,
  );

  it('merges both lists newest first, cuts the page and counts all of them', async () => {
    const page = await firstValueFrom(history.page({ limit: 2, offset: 1 }));
    expect(page.items.map((i) => i.id)).toEqual(['e1', 'g1']);
    expect(page.total).toBe(3);
  });

  it('keeps one kind, and searches the prompt of a generation and the settings of an edit', async () => {
    expect((await firstValueFrom(history.page({ limit: 10, offset: 0, kind: 'video_edit' }))).items.map((i) => i.id)).toEqual(['e1']);
    expect((await firstValueFrom(history.page({ limit: 10, offset: 0, q: 'FOX' }))).items.map((i) => i.id)).toEqual(['g2']);
    expect((await firstValueFrom(history.page({ limit: 10, offset: 0, q: 'scale' }))).items.map((i) => i.id)).toEqual(['e1']);
  });
});
