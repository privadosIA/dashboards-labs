import { AnimationFailure, type MakeClipStep } from '@lab/animation-core';
import { ApiError } from '@lab/api-client';
import { firstValueFrom, lastValueFrom, of, throwError, toArray } from 'rxjs';

import { ServerAnimation, type AnimationApi } from './server.adapter';

interface Call {
  method: string;
  path: string;
  options?: { path?: Record<string, string>; body?: unknown; query?: Record<string, unknown> };
}

/** An API that records the calls and answers what the spec says, per path; a `fail` is what the next call is refused with. */
class Api {
  calls: Call[] = [];
  fail?: ApiError;
  answers = new Map<string, unknown[]>();
  answer(path: string, ...list: unknown[]): void {
    this.answers.set(path, list);
  }
  private call(method: string, path: string, options?: Call['options']) {
    this.calls.push({ method, path, options });
    if (this.fail) return throwError(() => this.fail);
    const list = this.answers.get(`${method} ${path}`) ?? [];
    return of(list.length > 1 ? list.shift() : list[0] ?? {});
  }
  get = ((path: string, options?: Call['options']) => this.call('get', path, options)) as unknown as AnimationApi['get'];
  post = ((path: string, options?: Call['options']) => this.call('post', path, options)) as unknown as AnimationApi['post'];
  put = ((path: string, options?: Call['options']) => this.call('put', path, options)) as unknown as AnimationApi['put'];
  delete = ((path: string, options?: Call['options']) => this.call('delete', path, options)) as unknown as AnimationApi['delete'];
  urlOf = (address: string): string => `http://server${address}`;
}

describe('ServerAnimation: the video backgrounds of a piece', () => {
  let api: Api;
  let port: ServerAnimation;
  beforeEach(() => {
    api = new Api();
    port = new ServerAnimation(api as unknown as AnimationApi, { pollMs: 1, client: 'dashboard-full' });
  });

  it('lists the backgrounds with the pieces that play them', async () => {
    api.answer('get /api/music-motion/pieces/{id}/backgrounds', { backgrounds: [{ name: 'verso1.mp4', seconds: 6.7, width: 1280, height: 720, fps: 30, size: 900, source: 'generation:g1', used_by: ['p1'] }, { name: 'old.mp4', seconds: 3, width: 640, height: 360, fps: 24, size: 10, source: 'upload', used_by: [] }] });
    expect(await firstValueFrom(port.pieceBackgrounds('mm-1'))).toEqual([
      { name: 'verso1.mp4', seconds: 6.7, width: 1280, height: 720, fps: 30, sizeBytes: 900, source: 'generation:g1', usedBy: ['p1'] },
      { name: 'old.mp4', seconds: 3, width: 640, height: 360, fps: 24, sizeBytes: 10, source: 'upload', usedBy: [] },
    ]);
  });

  it('copies a generation, keeping the name only when one is given', async () => {
    api.answer('post /api/music-motion/pieces/{id}/backgrounds', { name: 'g1.mp4', seconds: 6.7, width: 1280, height: 720, fps: 30 });
    expect(await firstValueFrom(port.addPieceBackground('mm-1', 'generation:g1'))).toEqual({ name: 'g1.mp4', seconds: 6.7, width: 1280, height: 720, fps: 30 });
    expect(api.calls.at(-1)?.options?.body).toEqual({ from: 'generation:g1' });
    await firstValueFrom(port.addPieceBackground('mm-1', 'generation:g1', 'verso1.mp4'));
    expect(api.calls.at(-1)?.options?.body).toEqual({ from: 'generation:g1', name: 'verso1.mp4' });
  });

  it('uploads the video as it is, with `adult` in the query only when it is for adults', async () => {
    const file = new Blob(['video']);
    await firstValueFrom(port.uploadPieceBackground('mm-1', 'a.mp4', file));
    expect(api.calls.at(-1)).toMatchObject({ method: 'put', path: '/api/music-motion/pieces/{id}/backgrounds/{name}', options: { path: { id: 'mm-1', name: 'a.mp4' }, body: file } });
    expect(api.calls.at(-1)?.options?.query).toBeUndefined();
    await firstValueFrom(port.uploadPieceBackground('mm-1', 'b.mp4', file, { adult: true }));
    expect(api.calls.at(-1)?.options?.query).toEqual({ adult: true });
  });

  it('removes a background and gives the address to play it', async () => {
    await firstValueFrom(port.deletePieceBackground('mm-1', 'a.mp4'));
    expect(api.calls.at(-1)).toMatchObject({ method: 'delete', path: '/api/music-motion/pieces/{id}/backgrounds/{name}', options: { path: { id: 'mm-1', name: 'a.mp4' } } });
    expect(port.backgroundUrl('mm-1', 'a b.mp4')).toBe('http://server/api/music-motion/pieces/mm-1/backgrounds/a%20b.mp4/file');
  });

  it('turns the refusals into the failure the screen reads, with the code of the server’s error', async () => {
    for (const [status, kind] of [[400, 'refused'], [404, 'missing'], [409, 'busy'], [422, 'refused'], [503, 'unavailable']] as const) {
      api.fail = new ApiError(status, 'conflict', `refused with ${status}`);
      const failure = await firstValueFrom(port.addPieceBackground('mm-1', 'generation:g1')).catch((e) => e);
      expect(failure).toBeInstanceOf(AnimationFailure);
      expect([failure.kind, failure.reason, failure.code]).toEqual([kind, `refused with ${status}`, 'conflict']);
    }
    api.fail = new ApiError(422, 'content_not_allowed', 'adult content is not kept on this server');
    const adult = await firstValueFrom(port.uploadPieceBackground('mm-1', 'a.mp4', new Blob(['v']), { adult: true })).catch((e) => e);
    expect([adult.kind, adult.code]).toEqual(['refused', 'content_not_allowed']);
  });
});

describe('ServerAnimation: making a clip for a piece', () => {
  let api: Api;
  let port: ServerAnimation;
  beforeEach(() => {
    api = new Api();
    port = new ServerAnimation(api as unknown as AnimationApi, { pollMs: 1, client: 'dashboard-full' });
  });

  const video = (id: string, available = true, extra: Record<string, unknown> = {}) => ({ id, name: id, description: '', engine: 'wan', available, clip_seconds: 4, duration: { min: 2, max: 10, default: 5 }, audio: false, default: false, ...extra });

  it('lists the options that make a video from a text, the available ones first, and leaves out the 3D scene', async () => {
    api.answer('get /api/generation/options', { video: [video('h3-full', false, { reason: 'no key', engine: 'minimax-h3' }), video('scene', true, { engine: 'blender' }), video('wan-low', true, { default: true })], image_models: [], aspect_ratios: [], qualities: [] });
    expect(await firstValueFrom(port.clipOptions())).toEqual([
      { id: 'wan-low', name: 'wan-low', available: true, clipSeconds: 4, minSeconds: 2, maxSeconds: 10, isDefault: true },
      { id: 'h3-full', name: 'h3-full', available: false, reason: 'no key', clipSeconds: 4, minSeconds: 2, maxSeconds: 10, isDefault: false },
    ]);
  });

  it('asks for the piece’s length and shape with the dashboard’s name, follows the generation and keeps the video in the piece', async () => {
    api.answer('post /api/generations', { id: 'api-gen-1234567' });
    api.answer('get /api/generations/{id}', { id: 'api-gen-1234567', state: 'queued', progress: 0 }, { id: 'api-gen-1234567', state: 'running', progress: 40 }, { id: 'api-gen-1234567', state: 'running', progress: 40 }, { id: 'api-gen-1234567', state: 'done', progress: 100 });
    api.answer('post /api/music-motion/pieces/{id}/backgrounds', { name: 'p1-234567.mp4', seconds: 6.7, width: 1280, height: 720, fps: 30 });
    const steps = await lastValueFrom(port.makePieceClip('mm-1', { piece: 'p1', prompt: 'a quiet town', option: 'wan-low', seconds: 6.74, aspectRatio: '16:9' }).pipe(toArray()));
    expect(steps).toEqual<MakeClipStep[]>([
      { state: 'queued', progress: 0, generation: 'api-gen-1234567' },
      { state: 'running', progress: 40, generation: 'api-gen-1234567' },
      { state: 'copying', generation: 'api-gen-1234567' },
      { state: 'done', generation: 'api-gen-1234567', clip: { name: 'p1-234567.mp4', seconds: 6.7, width: 1280, height: 720, fps: 30 } },
    ]);
    expect(api.calls.find((c) => c.method === 'post' && c.path === '/api/generations')?.options?.body).toEqual({ prompt: 'a quiet town', option: 'wan-low', duration: 6.74, aspect_ratio: '16:9', quality: 'normal', client: 'dashboard-full' });
    expect(api.calls.at(-1)).toMatchObject({ method: 'post', path: '/api/music-motion/pieces/{id}/backgrounds', options: { path: { id: 'mm-1' }, body: { from: 'generation:api-gen-1234567', name: 'p1-234567.mp4' } } });
  });

  it('sends `adult` and the quality only when they were asked', async () => {
    api.answer('post /api/generations', { id: 'g2' });
    api.answer('get /api/generations/{id}', { id: 'g2', state: 'done', progress: 100 });
    api.answer('post /api/music-motion/pieces/{id}/backgrounds', { name: 'p2.mp4', seconds: 1, width: 1, height: 1, fps: 1 });
    await lastValueFrom(port.makePieceClip('mm-1', { piece: 'p2', prompt: 'x', option: 'ltx', seconds: 3, aspectRatio: '9:16', quality: 'high', adult: true }));
    expect(api.calls.find((c) => c.path === '/api/generations')?.options?.body).toMatchObject({ aspect_ratio: '9:16', quality: 'high', adult: true });
  });

  it('says why a generation failed, and does not copy anything', async () => {
    api.answer('post /api/generations', { id: 'g3' });
    api.answer('get /api/generations/{id}', { id: 'g3', state: 'running', progress: 10 }, { id: 'g3', state: 'failed', progress: 10, error: 'out of memory' });
    const failure = await lastValueFrom(port.makePieceClip('mm-1', { piece: 'p1', prompt: 'x', option: 'ltx', seconds: 3, aspectRatio: '16:9' })).catch((e) => e);
    expect(failure).toBeInstanceOf(AnimationFailure);
    expect([failure.kind, failure.reason]).toEqual(['other', 'out of memory']);
    expect(api.calls.some((c) => c.path === '/api/music-motion/pieces/{id}/backgrounds')).toBe(false);
  });

  it('shows the refusal of the generation API as it comes', async () => {
    api.fail = new ApiError(422, 'validation_failed', 'duration 40 is above 10');
    const failure = await lastValueFrom(port.makePieceClip('mm-1', { piece: 'p1', prompt: 'x', option: 'ltx', seconds: 40, aspectRatio: '16:9' })).catch((e) => e);
    expect([failure.kind, failure.reason]).toEqual(['refused', 'duration 40 is above 10']);
  });
});
