import { ApiError } from '@lab/api-client';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';

import { AnimationFailure } from '@lab/animation-core';
import { serverCatalog, serverDraft, serverPiece, serverPreset, serverReference } from './server.fixture';
import { ServerAnimation, type AnimationApi } from './server.adapter';

interface Call {
  path: string;
  query?: Record<string, unknown>;
}

/** A server that pages: it answers the body it was given for a path, with the total, and records what it was asked. */
class PagingApi {
  calls: Call[] = [];
  fail?: ApiError;
  bodies = new Map<string, unknown>();
  total = 42;

  getPage = ((path: string, options?: { query?: Record<string, unknown> }) => {
    this.calls.push({ path, query: options?.query });
    if (this.fail) return throwError(() => this.fail);
    return of({ items: this.bodies.get(path) ?? [], total: this.total });
  }) as unknown as AnimationApi['getPage'];
  get = (() => of(serverCatalog)) as unknown as AnimationApi['get'];
  urlOf = (a: string) => `http://server${a}`;
}

const setup = () => {
  const api = new PagingApi();
  return { api, port: new ServerAnimation(api as unknown as AnimationApi, { pollMs: 5, client: 'dashboard-full' }) };
};
const first = <T>(o: Observable<T>) => firstValueFrom(o);

describe('ServerAnimation: the lists that page on the server', () => {
  it('reads a page of the pieces of one song, with the search and the total of the server', async () => {
    const { api, port } = setup();
    api.bodies.set('/api/music-motion/pieces', [serverPiece({ id: 'api-mm-a' }), serverPiece({ id: 'api-mm-b' })]);
    const page = await first(port.piecesPage({ limit: 10, offset: 20, q: 'night', project: 'p', track_id: 't', variant: 0 }));
    expect(api.calls).toEqual([{ path: '/api/music-motion/pieces', query: { limit: 10, offset: 20, q: 'night', project: 'p', track_id: 't', variant: 0 } }]);
    expect(page.items.map((p) => p.id)).toEqual(['api-mm-a', 'api-mm-b']);
    expect(page.total).toBe(42);
  });

  it('reads a page of the references with their state, taking the list out of its wrapper', async () => {
    const { api, port } = setup();
    api.bodies.set('/api/music-motion/references', { references: [serverReference({ id: 'r1' })] });
    const page = await first(port.referencesPage({ limit: 10, offset: 0, state: 'ready' }));
    expect(api.calls[0].query).toEqual({ limit: 10, offset: 0, state: 'ready' });
    expect(page.items.map((r) => r.id)).toEqual(['r1']);
    expect(page.total).toBe(42);
  });

  it('reads a page of the drafts, of the styles and of the library', async () => {
    const { api, port } = setup();
    api.bodies.set('/api/music-motion/part-drafts', { drafts: [serverDraft({ id: 'd1' })] });
    api.bodies.set('/api/music-motion/presets', { presets: [serverPreset({ id: 'p1' })] });
    api.bodies.set('/api/music-motion/library/characters', { characters: [{ name: 'fox', description: 'A fox', poses: ['idle'], expressions: ['happy'], source: 'user' }] });
    api.bodies.set('/api/music-motion/library/backgrounds', { backgrounds: [{ name: 'dusk', description: 'A dusk', source: 'builtin' }] });
    expect((await first(port.draftsPage({ limit: 5, offset: 0, state: 'failed' }))).items.map((d) => d.id)).toEqual(['d1']);
    expect((await first(port.presetsPage({ limit: 5, offset: 0 }))).items.map((p) => p.id)).toEqual(['p1']);
    expect((await first(port.libraryPage('character', { limit: 5, offset: 0 }))).items).toEqual([{ name: 'fox', description: 'A fox', poses: ['idle'], expressions: ['happy'], source: 'user' }]);
    expect((await first(port.libraryPage('background', { limit: 5, offset: 0, q: 'du' }))).items).toEqual([{ name: 'dusk', description: 'A dusk', source: 'builtin' }]);
    expect(api.calls.map((c) => c.path)).toEqual(['/api/music-motion/part-drafts', '/api/music-motion/presets', '/api/music-motion/library/characters', '/api/music-motion/library/backgrounds']);
    expect(api.calls[3].query).toEqual({ limit: 5, offset: 0, q: 'du' });
  });

  it('reads a page of the user\'s own parts', async () => {
    const { api, port } = setup();
    api.bodies.set('/api/music-motion/parts', [{ name: 'bars', description: 'Bars', levels: ['simple'], cost_ms: 60, source: 'user', fixed_copy: true, params: [] }]);
    const page = await first(port.partsPage({ limit: 10, offset: 0, source: 'user' }));
    expect(api.calls[0].query).toEqual({ limit: 10, offset: 0, source: 'user' });
    expect(page.items.map((p) => p.name)).toEqual(['bars']);
  });

  it('turns a refusal into the failure of the port, with the server\'s words', async () => {
    const { api, port } = setup();
    api.fail = new ApiError(400, 'invalid_request', 'variant: a whole number from 0');
    await expect(first(port.piecesPage({ limit: 10, offset: 0, variant: -1 }))).rejects.toBeInstanceOf(AnimationFailure);
  });
});
