import { AnimationFailure } from '@lab/animation-core';
import { ApiError } from '@lab/api-client';
import { firstValueFrom, of, throwError } from 'rxjs';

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

const SCRIPT = { version: 1, pieces: [{ id: 'p1', start: 0, end: 10, part: 'flat-slabs' }], video: [{ id: 'v1-a', clip: 'a.mp4', start: 0, end: 4 }, { id: 'v1-b', clip: 'a.mp4', start: 4, end: 8, clip_start: 4 }] };

describe('ServerAnimation: the video track of a piece', () => {
  let api: Api;
  let port: ServerAnimation;
  beforeEach(() => {
    api = new Api();
    port = new ServerAnimation(api as unknown as AnimationApi, { pollMs: 1, client: 'dashboard-full' });
  });

  it('cuts an item and answers the script as the server saved it', async () => {
    api.answer('post /api/music-motion/pieces/{id}/video/split', SCRIPT);
    const script = await firstValueFrom(port.splitVideoItem('mm-1', 'v1', 4));
    expect(script.video?.map((i) => i.id)).toEqual(['v1-a', 'v1-b']);
    expect(api.calls.at(-1)).toMatchObject({ method: 'post', path: '/api/music-motion/pieces/{id}/video/split', options: { path: { id: 'mm-1' }, body: { item: 'v1', at: 4 } } });
    await firstValueFrom(port.splitVideoItem('mm-1', 'v1', 4, ['left', 'right']));
    expect(api.calls.at(-1)?.options?.body).toEqual({ item: 'v1', at: 4, ids: ['left', 'right'] });
  });

  it('joins two items', async () => {
    api.answer('post /api/music-motion/pieces/{id}/video/join', { version: 1, pieces: SCRIPT.pieces, video: [{ id: 'v1-a', clip: 'a.mp4', start: 0, end: 8 }] });
    const script = await firstValueFrom(port.joinVideoItems('mm-1', 'v1-a', 'v1-b'));
    expect(script.video).toEqual([{ id: 'v1-a', clip: 'a.mp4', start: 0, end: 8 }]);
    expect(api.calls.at(-1)?.options?.body).toEqual({ first: 'v1-a', second: 'v1-b' });
  });

  it('says what the server refuses: 422 is refused, 404 is missing, 409 is busy', async () => {
    const kinds: [number, string][] = [[422, 'refused'], [404, 'missing'], [409, 'busy']];
    for (const [status, kind] of kinds) {
      api.fail = new ApiError(status, 'conflict', 'because');
      await expect(firstValueFrom(port.splitVideoItem('mm-1', 'v1', 4))).rejects.toMatchObject({ kind });
      await expect(firstValueFrom(port.joinVideoItems('mm-1', 'a', 'b'))).rejects.toBeInstanceOf(AnimationFailure);
    }
  });

  it('gives the addresses of the strip and of a picture of a clip', () => {
    expect(port.clipThumbsUrl('mm-1', 'a b.mp4', 11.6, 59.9)).toBe('http://server/api/music-motion/pieces/mm-1/backgrounds/a%20b.mp4/thumbs?count=12&height=60');
    expect(port.clipFrameUrl('mm-1', 'a.mp4', 2.5)).toBe('http://server/api/music-motion/pieces/mm-1/backgrounds/a.mp4/frame?t=2.5');
    expect(port.clipFrameUrl('mm-1', 'a.mp4', 2.5, 320)).toBe('http://server/api/music-motion/pieces/mm-1/backgrounds/a.mp4/frame?t=2.5&width=320');
  });

  it('reads the track and the layer flag of a preview, with the address of each clip', async () => {
    api.answer('post /api/music-motion/pieces/{id}/preview', {
      width: 1280,
      height: 720,
      fps: 30,
      scenes: [{ id: 'p1', start: 0, end: 10, html: '<p>', layer: true }, { id: 'p2', start: 10, end: 20, html: '<p>' }],
      video: [{ id: 'v1', clip: 'a.mp4', url: '/api/music-motion/pieces/mm-1/backgrounds/a.mp4/file', media_type: 'video/mp4', file_seconds: 6, start: 0, end: 10, build_seconds: 11, scrim: 0.3, transition_seconds: 1, from: 0, to: 6, speed: 0.6, repeats: true }],
      replacements: [],
    });
    const preview = await firstValueFrom(port.previewPages('mm-1'));
    expect(preview.scenes.map((s) => s.layer)).toEqual([true, undefined]);
    expect(preview.video).toEqual([{ id: 'v1', clip: 'a.mp4', url: 'http://server/api/music-motion/pieces/mm-1/backgrounds/a.mp4/file', mediaType: 'video/mp4', fileSeconds: 6, start: 0, end: 10, buildSeconds: 11, scrim: 0.3, transitionSeconds: 1, from: 0, to: 6, speed: 0.6, repeats: true }]);
  });

  it('leaves `video` out of a preview that has no track', async () => {
    api.answer('post /api/music-motion/pieces/{id}/preview', { width: 1, height: 1, fps: 30, scenes: [], replacements: [] });
    expect('video' in (await firstValueFrom(port.previewPages('mm-1')))).toBe(false);
  });

  it('sends the script with its track as it is', async () => {
    api.answer('put /api/music-motion/pieces/{id}/script', { id: 'mm-1', script: SCRIPT });
    await firstValueFrom(port.saveScript('mm-1', SCRIPT as never)).catch(() => undefined);
    expect(api.calls.find((c) => c.method === 'put')?.options?.body).toEqual(SCRIPT);
  });
});
