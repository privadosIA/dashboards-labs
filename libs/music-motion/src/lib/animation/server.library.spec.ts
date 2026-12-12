import { ApiError } from '@lab/api-client';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';

import { AnimationFailure } from '@lab/animation-core';
import { serverCatalog, serverDetail, serverDraft, serverLearning } from './server.fixture';
import { ServerAnimation, type AnimationApi } from './server.adapter';
import { toDetail, toDraft, toPart, toProposalState } from './server-mapping';

interface Call {
  method: string;
  path: string;
  options?: { path?: { id?: string; name?: string }; body?: unknown; query?: Record<string, string> };
}

const MASCOT_LIST = { characters: [{ name: 'mascot', description: 'A friendly bot', poses: ['idle', 'wave'], expressions: ['happy'], source: 'builtin' }, { name: 'fox', description: 'A fox', poses: ['idle'], expressions: ['happy'], source: 'user' }] };
const BACKGROUND_LIST = { backgrounds: [{ name: 'city', description: 'A city', source: 'builtin' }, { name: 'dusk', description: 'A dusk', source: 'user' }] };
const FOX = { name: 'fox', width: 400, height: 600, anchor: { x: 0.5, y: 1 }, default_pose: 'idle', default_expression: 'happy', expressions: ['happy'], poses: { idle: '<svg viewBox="0 0 1 1"/>' }, source: 'user' };
const DUSK = { name: 'dusk', svg: '<svg viewBox="0 0 1 1"/>', source: 'user' };

/** A server that answers what the new calls ask and records every call. */
class LibraryApi {
  calls: Call[] = [];
  /** The failure the next write gives, or nothing. */
  fail?: ApiError;
  catalogReads = 0;
  detail = serverDetail();

  private record(method: string, path: string, options?: Call['options']): Observable<never> | null {
    this.calls.push({ method, path, options });
    return this.fail && method !== 'get' ? throwError(() => this.fail) : null;
  }

  get = ((path: string, options?: Call['options']) => {
    this.record('get', path, options);
    if (path === '/api/music-motion/catalog') {
      this.catalogReads++;
      return of(serverCatalog);
    }
    if (path === '/api/music-motion/library/characters') return of(MASCOT_LIST);
    if (path === '/api/music-motion/library/backgrounds') return of(BACKGROUND_LIST);
    if (path === '/api/music-motion/library/characters/{name}') return options!.path!.name === 'fox' ? of(FOX) : throwError(() => new ApiError(404, 'unknown', 'no character "ghost"'));
    if (path === '/api/music-motion/library/backgrounds/{name}') return of(DUSK);
    if (path === '/api/music-motion/learnings') return of({ learnings: [serverLearning()] });
    if (path === '/api/music-motion/pieces/{id}') return of(this.detail);
    return throwError(() => new ApiError(404, 'unknown', `unexpected ${path}`));
  }) as unknown as AnimationApi['get'];

  post = ((path: string, options?: Call['options']) => this.record('post', path, options) ?? (path === '/api/music-motion/parts' ? of({ name: 'bars', description: 'Bars', levels: ['simple'], cost_ms: 60, source: 'user', fixed_copy: true, params: [] }) : of(FOX))) as unknown as AnimationApi['post'];
  put = ((path: string, options?: Call['options']) => this.record('put', path, options) ?? of(path.includes('backgrounds') ? DUSK : FOX)) as unknown as AnimationApi['put'];
  patch = ((path: string, options?: Call['options']) => this.record('patch', path, options) ?? of({ ...this.detail, ...(options!.body as object) })) as unknown as AnimationApi['patch'];
  delete = ((path: string, options?: Call['options']) => this.record('delete', path, options) ?? of(undefined)) as unknown as AnimationApi['delete'];
  urlOf = (a: string) => `http://server${a}`;
}

const setup = () => {
  const api = new LibraryApi();
  return { api, port: new ServerAnimation(api as unknown as AnimationApi, { pollMs: 5, client: 'dashboard-full' }) };
};
const first = <T>(o: Observable<T>) => firstValueFrom(o);
const failure = async (o: Observable<unknown>): Promise<AnimationFailure> => {
  try {
    await first(o);
  } catch (e) {
    expect(e).toBeInstanceOf(AnimationFailure);
    return e as AnimationFailure;
  }
  throw new Error('it should have failed');
};
const call = (api: LibraryApi, method: string, path: string) => api.calls.find((c) => c.method === method && c.path === path);

describe('ServerAnimation: the library of characters and backgrounds', () => {
  it('lists the characters and the backgrounds with their source', async () => {
    const { port } = setup();
    const characters = await first(port.libraryItems('character'));
    expect(characters).toEqual([
      { name: 'mascot', description: 'A friendly bot', poses: ['idle', 'wave'], expressions: ['happy'], source: 'builtin' },
      { name: 'fox', description: 'A fox', poses: ['idle'], expressions: ['happy'], source: 'user' },
    ]);
    expect(await first(port.libraryItems('background'))).toEqual([
      { name: 'city', description: 'A city', source: 'builtin' },
      { name: 'dusk', description: 'A dusk', source: 'user' },
    ]);
  });

  it('reads one character with the text of each pose, and one background with its drawing', async () => {
    const { port } = setup();
    const fox = await first(port.libraryItem('character', 'fox'));
    expect(fox).toMatchObject({ name: 'fox', description: 'A fox', source: 'user', width: 400, height: 600, anchor: { x: 0.5, y: 1 }, defaultPose: 'idle', drawings: { idle: '<svg viewBox="0 0 1 1"/>' } });
    expect((await first(port.libraryItem('background', 'dusk'))).drawings).toEqual({ background: '<svg viewBox="0 0 1 1"/>' });
  });

  it('says a name that does not exist is missing, with the server\'s words', async () => {
    const { port } = setup();
    expect(await failure(port.libraryItem('character', 'ghost'))).toMatchObject({ kind: 'missing', reason: 'no character "ghost"' });
  });

  it('adds with the manifest and the files, replaces and deletes, and each write drops the catalog it kept', async () => {
    const { api, port } = setup();
    await first(port.catalog());
    await first(port.catalog());
    expect(api.catalogReads).toBe(1); // kept
    const input = { manifest: { name: 'fox', poses: { idle: 'idle.svg' } }, files: { 'idle.svg': '<svg viewBox="0 0 1 1"/>' } };
    await first(port.addLibraryItem('character', input));
    expect(call(api, 'post', '/api/music-motion/library/characters')!.options!.body).toEqual(input);
    await first(port.catalog());
    expect(api.catalogReads).toBe(2); // asked again
    await first(port.replaceLibraryItem('character', 'fox', input));
    expect(call(api, 'put', '/api/music-motion/library/characters/{name}')!.options).toMatchObject({ path: { name: 'fox' }, body: input });
    await first(port.catalog());
    expect(api.catalogReads).toBe(3);
    await first(port.removeLibraryItem('background', 'dusk'));
    expect(call(api, 'delete', '/api/music-motion/library/backgrounds/{name}')!.options).toMatchObject({ path: { name: 'dusk' } });
    await first(port.catalog());
    expect(api.catalogReads).toBe(4);
  });

  it.each([
    [409, 'busy', 'the character "fox" already exists'],
    [422, 'refused', 'idle.svg: a script is not allowed\nidle.svg: foreignObject is not allowed'],
    [403, 'refused', 'the character "mascot" comes with the program'],
    [404, 'missing', 'no character "ghost"'],
  ])('turns a %i of a write into a %s failure with the server\'s reason', async (status, kind, reason) => {
    const { api, port } = setup();
    const input = { manifest: {}, files: {} };
    for (const write of [() => port.addLibraryItem('character', input), () => port.replaceLibraryItem('character', 'x', input), () => port.removeLibraryItem('character', 'x')]) {
      api.fail = new ApiError(status, 'unknown', reason);
      expect(await failure(write())).toMatchObject({ kind, reason });
    }
  });

  it('keeps the catalog it read when a write is refused', async () => {
    const { api, port } = setup();
    await first(port.catalog());
    api.fail = new ApiError(403, 'unknown', 'comes with the program');
    await failure(port.removeLibraryItem('character', 'mascot'));
    await first(port.catalog());
    expect(api.catalogReads).toBe(1);
  });
});

describe('ServerAnimation: a part kept at once and a learning deleted', () => {
  const text = { manifest: '{"name":"bars"}', fragment: '<div></div>' };

  it('keeps a part with POST /parts, no draft, and the catalog has it afterwards', async () => {
    const { api, port } = setup();
    await first(port.catalog());
    const part = await first(port.createPart(text));
    expect(part).toMatchObject({ name: 'bars', source: 'user', fixedCopy: true });
    expect(call(api, 'post', '/api/music-motion/parts')!.options!.body).toEqual({ manifest: '{"name":"bars"}', fragment: '<div></div>' });
    expect(call(api, 'post', '/api/music-motion/part-drafts')).toBeUndefined();
    expect((await first(port.catalog())).parts.filter((p) => p.name === 'bars')).toHaveLength(1);
    expect(api.catalogReads).toBe(1);
  });

  it.each([
    [409, 'busy', 'a part named "bars" already exists'],
    [422, 'refused', 'the fragment has a script\nthe manifest has no params'],
    [503, 'unavailable', 'no browser to check the part with'],
  ])('shows a %i as a %s failure and keeps nothing', async (status, kind, reason) => {
    const { api, port } = setup();
    await first(port.catalog());
    api.fail = new ApiError(status, 'unknown', reason);
    expect(await failure(port.createPart(text))).toMatchObject({ kind, reason });
    expect((await first(port.catalog())).parts.some((p) => p.name === 'bars')).toBe(false);
  });

  it('deletes a learning by its id, and a running one is busy', async () => {
    const { api, port } = setup();
    await first(port.removeLearning('learn-1'));
    expect(call(api, 'delete', '/api/music-motion/learnings/{id}')!.options).toMatchObject({ path: { id: 'learn-1' } });
    api.fail = new ApiError(409, 'unknown', 'the learning is still running');
    expect(await failure(port.removeLearning('learn-1'))).toMatchObject({ kind: 'busy', reason: 'the learning is still running' });
  });

  it('asks the learnings with `reference`, the contract\'s name', async () => {
    const { api, port } = setup();
    await first(port.learnings('ref-2'));
    expect(call(api, 'get', '/api/music-motion/learnings')!.options).toMatchObject({ query: { reference: 'ref-2' } });
    expect(call(api, 'get', '/api/music-motion/learnings')!.options!.query).not.toHaveProperty('reference_id');
  });
});

describe('ServerAnimation: the details of a piece', () => {
  it('sends only the fields given, with null for a cleared one, and the answer replaces the piece', async () => {
    const { api, port } = setup();
    const piece = await first(port.editPiece('api-mm-1', { title: 'New title', hook: null }));
    expect(call(api, 'patch', '/api/music-motion/pieces/{id}')!.options).toMatchObject({ path: { id: 'api-mm-1' }, body: { title: 'New title', hook: null } });
    expect(Object.keys(call(api, 'patch', '/api/music-motion/pieces/{id}')!.options!.body as object)).toEqual(['title', 'hook']);
    expect(piece.title).toBe('New title');
    // the list reads the same title
    const listed = await first(port.pieces());
    expect(listed.find((p) => p.id === 'api-mm-1')?.title).toBe('New title');
  });

  it.each([
    [409, 'busy', 'a proposal is being written'],
    [400, 'refused', 'the title is too long'],
    [404, 'missing', 'no piece'],
  ])('turns a %i into a %s failure', async (status, kind, reason) => {
    const { api, port } = setup();
    api.fail = new ApiError(status, 'unknown', reason);
    expect(await failure(port.editPiece('api-mm-1', { title: 'x' }))).toMatchObject({ kind, reason });
  });
});

describe('the new notes of the server, mapped', () => {
  it('maps world, hook, device and the fallback pieces of a piece, and none when the server sends none', () => {
    const with_ = toDetail(serverDetail({ world: 'a city', hook: 'a clock', device: 'split', fallback_pieces: ['p2', 'p3'] }));
    expect(with_).toMatchObject({ world: 'a city', hook: 'a clock', device: 'split', fallbackPieces: ['p2', 'p3'] });
    const without = toDetail(serverDetail());
    for (const key of ['world', 'hook', 'device', 'fallbackPieces']) expect(without).not.toHaveProperty(key);
  });

  it('maps the fallback pieces of a proposal state, and of the propose answer', async () => {
    expect(toProposalState({ state: 'done', what: 'all', started_at: '2026-11-09T10:00:00Z', script_fallback_pieces: ['p1'] }).fallbackPieces).toEqual(['p1']);
    expect(toProposalState({ state: 'done', what: 'all', started_at: '2026-11-09T10:00:00Z' })).not.toHaveProperty('fallbackPieces');
  });

  it('maps the repairs of a draft and the fixed copy of a part, absent when there are none', () => {
    expect(toDraft(serverDraft({ repairs: [{ kind: 'colour', count: 2 }, { kind: 'cut', count: 1 }] })).repairs).toEqual([{ kind: 'colour', count: 2 }, { kind: 'cut', count: 1 }]);
    expect(toDraft(serverDraft())).not.toHaveProperty('repairs');
    expect(toDraft(serverDraft({ repairs: [] }))).not.toHaveProperty('repairs');
    const part = { name: 'bars', description: '', levels: ['simple'], cost_ms: 1, over_video: false, source: 'user' as const, params: [] };
    expect(toPart({ ...part, fixed_copy: true })).toMatchObject({ fixedCopy: true });
    expect(toPart(part)).not.toHaveProperty('fixedCopy');
    expect(toPart({ ...part, fixed_copy: false })).not.toHaveProperty('fixedCopy');
  });
});
