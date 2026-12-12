import { ApiError } from '@lab/api-client';
import { AnimationFailure } from '@lab/animation-core';
import { firstValueFrom, of, throwError } from 'rxjs';

import { ServerAnimation, type AnimationApi } from './server.adapter';

const DESCRIPTION = { version: 1, camera: { lens: 50 } };

function setup(over: Partial<Record<'post' | 'postBlob', (path: string, options: { path?: object; body?: unknown }) => unknown>> = {}) {
  const calls: { method: string; path: string; options: { path?: object; body?: unknown } }[] = [];
  const api = {
    post: (path: string, options: { path?: object; body?: unknown }) => (calls.push({ method: 'post', path, options }), over.post ? over.post(path, options) : of({ piece: { id: 'p2', start: 10, end: 20, blender: { description: DESCRIPTION } }, resolved: DESCRIPTION, provider: 'ollama', model: 'gemma', attempts: 2, saved: false })),
    postBlob: (path: string, options: { path?: object; body?: unknown }) => (calls.push({ method: 'postBlob', path, options }), over.postBlob ? over.postBlob(path, options) : of({ body: new Blob(['png'], { type: 'image/png' }), contentType: 'image/png' })),
  } as unknown as AnimationApi;
  return { port: new ServerAnimation(api, { client: 'dashboard-full' }), calls };
}

describe('writing the 3D scene of a piece', () => {
  it('asks the piece\'s route with the idea and without saving, and answers the description and who wrote it', async () => {
    const { port, calls } = setup();
    const out = await firstValueFrom(port.writeScenePiece!('pc1', 'p2', { idea: 'a title' }));
    expect(calls).toEqual([{ method: 'post', path: '/api/music-motion/pieces/{id}/script/{piece}/blender', options: { path: { id: 'pc1', piece: 'p2' }, body: { idea: 'a title', save: false } } }]);
    expect(out).toEqual({ description: DESCRIPTION, resolved: DESCRIPTION, provider: 'ollama', model: 'gemma', attempts: 2 });
  });

  it('sends the description to change, the one the editor holds', async () => {
    const { port, calls } = setup();
    await firstValueFrom(port.writeScenePiece!('pc1', 'p2', { idea: 'further away', description: DESCRIPTION }));
    expect(calls[0].options.body).toEqual({ idea: 'further away', save: false, description: DESCRIPTION });
  });

  it('says why in kinds: refused (422), busy (409), unavailable (503) and a piece the server does not have (404)', async () => {
    for (const [status, kind] of [[422, 'refused'], [409, 'busy'], [503, 'unavailable'], [404, 'missing']] as const) {
      const { port } = setup({ post: () => throwError(() => new ApiError(status, 'unknown', `said ${status}`)) });
      const e = await firstValueFrom(port.writeScenePiece!('pc1', 'p2', { idea: 'x' })).catch((x) => x);
      expect(e).toBeInstanceOf(AnimationFailure);
      expect([(e as AnimationFailure).kind, (e as AnimationFailure).reason]).toEqual([kind, `said ${status}`]);
    }
  });
});

describe('a frame of a 3D piece that is not saved', () => {
  it('posts the description, the second and the width to the piece\'s route and answers the picture', async () => {
    const { port, calls } = setup();
    const png = await firstValueFrom(port.sceneFrame!('pc1', 'p2', { description: DESCRIPTION, t: 2.5, width: 480 }));
    expect(png.type).toBe('image/png');
    expect(calls).toEqual([{ method: 'postBlob', path: '/api/music-motion/pieces/{id}/script/{piece}/blender/frame', options: { path: { id: 'pc1', piece: 'p2' }, body: { description: DESCRIPTION, t: 2.5, width: 480 } } }]);
  });

  it('is refused with the faults in the server\'s words, and unavailable without Blender', async () => {
    const bad = setup({ postBlob: () => throwError(() => new ApiError(400, 'invalid_request', 'camera.keys[1].t: 9 is outside the piece')) });
    const e = await firstValueFrom(bad.port.sceneFrame!('pc1', 'p2', { description: {}, t: 1 })).catch((x) => x);
    expect([e.kind, e.reason]).toEqual(['refused', 'camera.keys[1].t: 9 is outside the piece']);
    const none = setup({ postBlob: () => throwError(() => new ApiError(503, 'unavailable', 'Blender is not installed')) });
    expect(((await firstValueFrom(none.port.sceneFrame!('pc1', 'p2', { description: DESCRIPTION, t: 1 })).catch((x) => x)) as AnimationFailure).kind).toBe('unavailable');
  });
});

describe('what the server says of a 3D piece in the preview, the review and its frame', () => {
  it('marks a 3D scene of the preview, which has no page', async () => {
    const { port } = setup({ post: () => of({ width: 1280, height: 720, fps: 30, scenes: [{ id: 'p1', start: 0, end: 10, html: '<html></html>' }, { id: 'p2', start: 10, end: 20, html: '', blender: true }], replacements: [] }) });
    const preview = await firstValueFrom(port.previewPages!('pc1'));
    expect(preview.scenes[0].blender).toBeUndefined();
    expect(preview.scenes[1]).toMatchObject({ id: 'p2', html: '', blender: true });
  });

  it('draws the frame of the saved piece at a song second with Blender or Chrome, asking by query', async () => {
    const calls: unknown[] = [];
    const api = { getBlob: (path: string, options: unknown) => (calls.push([path, options]), of({ body: new Blob(['png'], { type: 'image/png' }), contentType: 'image/png' })) } as unknown as AnimationApi;
    const png = await firstValueFrom(new ServerAnimation(api, { client: 'dashboard-full' }).pieceFrame!('pc1', 12.5));
    expect(png.type).toBe('image/png');
    expect(calls).toEqual([['/api/music-motion/pieces/{id}/frame', { path: { id: 'pc1' }, query: { t: 12.5 } }]]);
  });
});

