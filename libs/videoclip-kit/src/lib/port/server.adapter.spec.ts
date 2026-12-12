import { ApiError } from '@lab/api-client';
import { firstValueFrom, of, throwError } from 'rxjs';

import type { RunProgress } from './model';
import { VideoclipFailed } from './port';
import { ServerVideoclip, failure, type EventsLike, type VideoclipApi } from './server.adapter';

const SONG = { project: 'lluvia', track: 'lluvia 1', variant: 0 };
const BASE = '/api/projects/{id}/songs/{track}/{variant}/chop';
const PATH = { id: 'lluvia', track: 'lluvia 1', variant: 0 };
const DIRECTION = {
  folder: 'out/chop/lluvia 1_v1',
  direction: {
    treatment: { logline: 'A runner', look: { palette: 'blue' }, arc: 'alone', cast: [{ name: 'Evan', description: 'tall', singer: true, reference: 'cast-evan.png', reference_source: 'generated' }], cast_approved: true, by: 'director', approved: true },
    pieces: [{ image_prompt: 'i', video_prompt: 'v', camera: 'c', cast: ['Evan'], singer_on_camera: true, continuity_note: 'n', by: 'director' }],
  },
  fallback: 1,
  suggestion: 'a larger model',
};
const MANIFEST = { seconds: 44.8, fps: 25, size: '1280x720', cut: { notes: ['note'], silence: { tail_seconds: 3.2, trimmed: true } }, pieces: [{ n: 1, start: 0, end: 6, seconds: 6, frames: 150, lines: [] }, { n: 2, start: 6, end: 9, seconds: 3, frames: 75, outro: true }] };

/** The API client with each call recorded and the answer chosen by the test. */
function stub(answers: Record<string, unknown> = {}, options: ConstructorParameters<typeof ServerVideoclip>[1] = {}) {
  const calls: { method: string; path: string; options: { path?: Record<string, unknown>; body?: unknown } | undefined }[] = [];
  const reply = (method: string) => (path: string, options?: { path?: Record<string, unknown>; body?: unknown }) => {
    calls.push({ method, path, options });
    const answer = answers[`${method} ${path}`];
    return answer instanceof Error ? throwError(() => answer) : of(answer ?? {});
  };
  const api = {
    get: reply('get'),
    post: reply('post'),
    put: reply('put'),
    urlOf: (a: string) => `http://server${a}`,
    streamUrl: (path: string, o: { path: { id: string } }) => `http://server${path.replace('{id}', o.path.id)}`,
    getBlobAt: (address: string) => {
      calls.push({ method: 'blob', path: address, options: undefined });
      const answer = answers[`blob ${address}`];
      return answer instanceof Error ? throwError(() => answer) : of({ body: new Blob([JSON.stringify(answer ?? MANIFEST)]), contentType: 'application/json' });
    },
  } as unknown as VideoclipApi;
  return { adapter: new ServerVideoclip(api, options), calls };
}

describe('ServerVideoclip', () => {
  it('chops with the options in the server words and maps the manifest', async () => {
    const { adapter, calls } = stub({ [`post ${BASE}`]: { folder: 'out/chop/x', manifest: MANIFEST } });
    const chop = await firstValueFrom(adapter.chop(SONG, { way: 'fixed', everySeconds: 6, tail: 'outro', keepEdits: true, minSeconds: 4 }));
    expect(calls[0]).toEqual({ method: 'post', path: BASE, options: { path: PATH, body: { way: 'fixed', min_seconds: 4, every_seconds: 6, tail: 'outro', keep_edits: true } } });
    expect(chop.silence).toEqual({ trimmed: true, tailSeconds: 3.2 });
    expect(chop.pieces[1].outro).toBe(true);
    expect(chop.notes).toEqual(['note']);
  });

  it('loads the chop from pieces.json and the direction, and says no chop on a 404', async () => {
    const address = '/api/projects/lluvia/artifacts/out/chop/lluvia%201_v1/pieces.json';
    const { adapter, calls } = stub({ [`get ${BASE}/direction`]: DIRECTION });
    const clip = await firstValueFrom(adapter.load(SONG));
    expect(calls[0].path).toBe(address);
    expect(clip.chop?.pieces).toHaveLength(2);
    expect(clip.direction.treatment?.castApproved).toBe(true);
    expect(clip.direction.prompts[0]).toMatchObject({ n: 1, imagePrompt: 'i', cast: ['Evan'], singerOnCamera: true });
    const none = stub({ [`blob ${address}`]: new ApiError(404, 'not_found', 'no') });
    expect(await firstValueFrom(none.adapter.load(SONG))).toEqual({ chop: null, direction: { treatment: null, prompts: [] } });
    expect(none.calls).toHaveLength(1);
  });

  it('writes the treatment with the idea, provider and model, and saves it without the pictures', async () => {
    const { adapter, calls } = stub({ [`post ${BASE}/treatment`]: DIRECTION, [`put ${BASE}/treatment`]: DIRECTION });
    await firstValueFrom(adapter.writeTreatment(SONG, ' a runner ', { provider: 'p', model: 'm' }));
    expect(calls[0].options?.body).toEqual({ idea: 'a runner', provider: 'p', model: 'm' });
    await firstValueFrom(adapter.saveTreatment(SONG, { logline: 'l', look: { palette: 'p' }, arc: 'a', cast: [{ name: 'Evan', description: 'd', singer: true }, { name: 'Mara', description: 'e', singer: false }], approved: true }));
    expect(calls[1].options?.body).toEqual({ logline: 'l', look: { palette: 'p' }, arc: 'a', cast: [{ name: 'Evan', description: 'd', singer: true }, { name: 'Mara', description: 'e' }], approved: true });
  });

  it('draws, uploads, approves and builds the picture address with the name url-encoded and a version', async () => {
    const { adapter, calls } = stub({ [`post ${BASE}/cast/{name}/reference`]: DIRECTION, [`put ${BASE}/cast/{name}/reference`]: DIRECTION, [`post ${BASE}/cast/approve`]: DIRECTION });
    await firstValueFrom(adapter.drawReference(SONG, 'Ana María'));
    expect(calls[0].options?.path).toEqual({ ...PATH, name: 'Ana María' });
    const file = new Blob(['x'], { type: 'image/png' });
    await firstValueFrom(adapter.uploadReference(SONG, 'Evan', file));
    expect(calls[1].options?.body).toBe(file);
    await firstValueFrom(adapter.approveCast(SONG));
    expect(calls[2].path).toBe(`${BASE}/cast/approve`);
    expect(adapter.referenceUrl(SONG, 'Ana María', 3)).toBe('http://server/api/projects/lluvia/songs/lluvia%201/0/chop/cast/Ana%20Mar%C3%ADa/reference?v=3');
  });

  it('refuses a picture that is too big or not png, jpeg or webp before sending anything', async () => {
    const { adapter, calls } = stub();
    await expect(firstValueFrom(adapter.uploadReference(SONG, 'Evan', new Blob(['x'], { type: 'image/gif' })))).rejects.toMatchObject({ kind: 'refused' });
    const big = new Blob([new Uint8Array(10 * 1024 * 1024 + 1)], { type: 'image/png' });
    await expect(firstValueFrom(adapter.uploadReference(SONG, 'Evan', big))).rejects.toMatchObject({ kind: 'tooBig' });
    expect(calls).toHaveLength(0);
  });

  it('writes the prompts (all or only the missing), edits one and rewrites one, and reads fallback and suggestion', async () => {
    const { adapter, calls } = stub({ [`post ${BASE}/prompts`]: DIRECTION, [`put ${BASE}/prompts/{n}`]: DIRECTION, [`post ${BASE}/prompts/{n}/rewrite`]: DIRECTION });
    const d = await firstValueFrom(adapter.writePrompts(SONG, true, { model: 'm' }));
    expect(calls[0].options?.body).toEqual({ only_missing: true, model: 'm' });
    expect(d.fallback).toBe(1);
    expect(d.suggestion).toBe('a larger model');
    await firstValueFrom(adapter.editPrompts(SONG, 2, { imagePrompt: 'x', singerOnCamera: false }));
    expect(calls[1].options).toEqual({ path: { ...PATH, n: 2 }, body: { image_prompt: 'x', singer_on_camera: false } });
    await firstValueFrom(adapter.rewritePrompts(SONG, 3, ' darker ', {}));
    expect(calls[2].options).toEqual({ path: { ...PATH, n: 3 }, body: { instruction: 'darker' } });
  });

  it('makes the project, and a dry run sends dry_run and the choices of each piece', async () => {
    const { adapter, calls } = stub({ [`post ${BASE}/project`]: { yaml: 'y', pieces: [{ n: 1, kind: 'generated', lyrics: 'none', scenes: ['p001a', 'p001b'], seconds: 4, cast: 'Evan', continues: 'p000z', ends_on: 'p002a', chain_clips: 4 }], shots: [{ scene: 'p001a', piece: 1, start: 0, end: 2, singer: true }], warnings: ['w'] } });
    const plan = await firstValueFrom(adapter.project(SONG, { yaml: 'y', continuity: 'continuous', chainClips: 3, provider: 'p', pieces: { 2: { kind: 'clip', clip: 'a.mp4', clipStart: 1, clipAudio: true, lyrics: 'subtitle' } } }, true));
    expect(calls[0].options?.body).toEqual({ yaml: 'y', continuity: 'continuous', chain_clips: 3, provider: 'p', pieces: { 2: { kind: 'clip', lyrics: 'subtitle', clip: 'a.mp4', clip_start: 1, clip_audio: true } }, dry_run: true });
    expect(plan.pieces[0]).toMatchObject({ cast: 'Evan', continues: 'p000z', endsOn: 'p002a', chainClips: 4, singer: false, outro: false });
    expect(plan.shots[0].singer).toBe(true);
    expect(plan.warnings).toEqual(['w']);
  });

  it('reads retouch_refs and whether the project retouches with Ideogram, and ignores what is not a picture name', async () => {
    const { adapter } = stub({ 'get /api/projects/{id}/config': { yaml: 'project: x', parsed: { defaults: { retouch: { model_set: { ideogram: true } } }, scenes: [{ id: 'p001a', prompt: 'a', retouch: 'cast-ana.png', retouch_refs: ['cast-luis.png', 3, ''] }, { id: 'p001b', prompt: 'b', retouch_refs: [] }] } } });
    const out = await firstValueFrom(adapter.scenes('p'));
    expect(out.ideogram).toBe(true);
    expect(out.scenes).toEqual([{ id: 'p001a', prompt: 'a', retouch: 'cast-ana.png', retouchRefs: ['cast-luis.png'] }, { id: 'p001b', prompt: 'b' }]);
    const plain = stub({ 'get /api/projects/{id}/config': { yaml: 'project: x', parsed: { defaults: { retouch: { steps: 20 } }, scenes: [] } } });
    expect((await firstValueFrom(plain.adapter.scenes('p'))).ideogram).toBeUndefined();
  });

  it('sends retouch_engine as the server names it, and every member of a shot comes back in the cast', async () => {
    const { adapter, calls } = stub({ [`post ${BASE}/project`]: { yaml: 'y', pieces: [{ n: 1, kind: 'generated', lyrics: 'none', scenes: ['p001a'], seconds: 4, cast: 'Ana, Luis' }], warnings: ['piece 2 shows Luis but the editing model redraws one picture'], shots: [] } });
    const plan = await firstValueFrom(adapter.project(SONG, { yaml: 'y', continuity: 'cast', retouchEngine: 'ideogram' }, true));
    expect(calls[0].options?.body).toEqual({ yaml: 'y', continuity: 'cast', retouch_engine: 'ideogram', dry_run: true });
    expect(plan.pieces[0].cast).toBe('Ana, Luis');
    expect(plan.warnings).toEqual(['piece 2 shows Luis but the editing model redraws one picture']);
    await firstValueFrom(adapter.project(SONG, { yaml: 'y', continuity: 'cast', retouchEngine: '' }, true));
    expect(calls[1].options?.body).toEqual({ yaml: 'y', continuity: 'cast', dry_run: true });
  });

  it('frees the cache of a project and of all, with what was skipped', async () => {
    const { adapter, calls } = stub({ 'post /api/projects/{id}/cache/clean': { id: 'p', files: 3, freed_bytes: 10, cache_bytes: 5 }, 'post /api/cache/clean': { files: 1, freed_bytes: 10, projects: [{ id: 'p', files: 1, freed_bytes: 10 }], skipped: [{ id: 'q', reason: 'a run' }] } });
    expect(await firstValueFrom(adapter.freeCache('p', true))).toEqual({ freedBytes: 10, cacheBytes: 5 });
    expect(calls[0].options).toEqual({ path: { id: 'p' }, body: { unused: true } });
    const all = await firstValueFrom(adapter.freeAllCache(false));
    expect(calls[1].options?.body).toEqual({ all: true });
    expect(all.skipped).toEqual([{ id: 'q', reason: 'a run' }]);
  });

  it.each([
    [404, 'notFound'],
    [409, 'busy'],
    [413, 'tooBig'],
    [422, 'refused'],
    [502, 'unavailable'],
    [503, 'unavailable'],
    [0, 'unreachable'],
  ])('a %d is a %s failure carrying the server words', async (status, kind) => {
    const { adapter } = stub({ [`post ${BASE}`]: new ApiError(status, 'unknown', 'the words of the server') });
    await expect(firstValueFrom(adapter.chop(SONG, {}))).rejects.toMatchObject({ kind, status, message: 'the words of the server' });
  });

  it('keeps a failure that is already one, and wraps anything else as unreachable', () => {
    const own = new VideoclipFailed('busy', 409, 'x');
    expect(failure(own)).toBe(own);
    expect(failure(new Error('boom'))).toMatchObject({ kind: 'unreachable', message: 'boom' });
  });

  it('reads the scenes of the config with a guard: depends_on, retouch and nothing it cannot read', async () => {
    const { adapter, calls } = stub({
      'get /api/projects/{id}/config': { yaml: 'project: x', parsed: { scenes: [{ id: 'p001a', prompt: 'a', retouch: 'cast-evan.png' }, { id: 'p001b', prompt: 'b', depends_on: 'p001a' }, { id: 'p001c', prompt: 'c', end_from: 'p002a' }, { nope: 1 }, null] } },
    });
    const out = await firstValueFrom(adapter.scenes('clip'));
    expect(calls[0].options).toEqual({ path: { id: 'clip' } });
    expect(out.yaml).toBe('project: x');
    expect(out.scenes).toEqual([{ id: 'p001a', prompt: 'a', retouch: 'cast-evan.png' }, { id: 'p001b', prompt: 'b', dependsOn: 'p001a' }, { id: 'p001c', prompt: 'c', endFrom: 'p002a' }]);
  });

  it('keeps every line of a 422 on saving a config', async () => {
    const lines = 'config: scene "a": one\nconfig: scene "b": two';
    const { adapter } = stub({ 'put /api/projects/{id}/config': new ApiError(422, 'validation_failed', lines) });
    await expect(firstValueFrom(adapter.saveScenes('clip', 'yaml'))).rejects.toMatchObject({ kind: 'refused', status: 422, message: lines });
  });

  it('estimates with the draft and the project, and launches a run with an empty body', async () => {
    const { adapter, calls } = stub({ 'post /api/estimate': { seconds: 300, source: 'mixed', cached_phases: 2 }, 'post /api/projects/{id}/runs': { run: { id: 'r1' } } });
    expect(await firstValueFrom(adapter.estimate('clip', 'y'))).toEqual({ seconds: 300, source: 'mixed', cachedPhases: 2 });
    expect(calls[0].options).toEqual({ body: { yaml: 'y', project: 'clip' } });
    expect(await firstValueFrom(adapter.startRun('clip'))).toBe('r1');
    expect(calls[1].options).toEqual({ path: { id: 'clip' }, body: {} });
  });

  it('follows a run: its state by asking, the scenes by its events, until it ends', async () => {
    const closed: string[] = [];
    let source: EventsLike | null = null;
    const states = ['running', 'running', 'succeeded'];
    const { adapter } = stub(
      {},
      {
        pollMs: 1,
        openEvents: (url) => {
          closed.push(`open ${url}`);
          return (source = { onmessage: null, close: () => closed.push('close') });
        },
      },
    );
    const api = (adapter as unknown as { api: { get: unknown } }).api;
    api.get = () => {
      const state = states.shift() ?? 'succeeded';
      if (state === 'running') (source as EventsLike | null)?.onmessage?.({ data: JSON.stringify({ type: 'phase_start', scene_id: 'p001a', phase: 'animate' }) });
      else (source as EventsLike | null)?.onmessage?.({ data: JSON.stringify({ type: 'phase_end', scene_id: 'p001a', phase: 'animate' }) });
      return of({ run: { id: 'r1', state, ...(state === 'succeeded' ? { artifact: 'out/clip.mp4' } : {}) } });
    };
    const seen: RunProgress[] = [];
    await new Promise<void>((ok) => adapter.watchRun('r1').subscribe({ next: (r) => seen.push(r), complete: ok }));
    expect(closed).toEqual(['open http://server/api/runs/r1/events', 'close']);
    expect(seen.at(-1)).toMatchObject({ state: 'succeeded', artifact: 'out/clip.mp4', scenes: [{ id: 'p001a', phase: 'animate', done: true }] });
    expect(seen[0].scenes).toEqual([{ id: 'p001a', phase: 'animate', done: false }]);
  });

  it('finds the pieces made from the song by its triple, and puts the clips in one', async () => {
    const { adapter, calls } = stub({
      'get /api/music-motion/pieces': [
        { id: 'a', title: 'A', source: { project: 'lluvia', track_id: 'lluvia 1', variant: 0 } },
        { id: 'b', source: { project: 'lluvia', track_id: 'lluvia 1', variant: 1 } },
        { id: 'c', title: 'C' },
      ],
    });
    expect(await firstValueFrom(adapter.piecesOf(SONG))).toEqual([{ id: 'a', title: 'A' }]);
    await firstValueFrom(adapter.useClips('a', 'clip', true));
    expect(calls[1]).toMatchObject({ path: '/api/music-motion/pieces/{id}/video/from-project', options: { path: { id: 'a' }, body: { project: 'clip', replace: true } } });
    await firstValueFrom(adapter.useClips('a', 'clip', false));
    expect(calls[2].options?.body).toEqual({ project: 'clip' });
  });

  it('reads the size of the cache of a project, and gives the address of its files', async () => {
    const { adapter } = stub({ 'get /api/projects/{id}': { cache_bytes: 123 } });
    expect(await firstValueFrom(adapter.cacheBytes('clip'))).toBe(123);
    expect(adapter.fileUrl('my clip', 'out/my clip.mp4')).toBe('http://server/api/projects/my%20clip/artifacts/out/my%20clip.mp4');
  });
});
