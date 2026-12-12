import { ApiError } from '@lab/api-client';
import { SceneFailed } from '@lab/blender-scene-kit';
import { firstValueFrom, of, throwError } from 'rxjs';

import { ServerBlenderScene, type SceneApi } from './blender-scene';

const context = { scope: '', seconds: 6, aspectRatio: '9:16' };
const description = { version: 1 };

function fake(over: Partial<SceneApi> = {}) {
  const posts: { path: string; body: unknown }[] = [];
  const api = {
    post: (path: string, options: { body: unknown }) => (posts.push({ path, body: options.body }), of({ description, resolved: description, provider: 'ollama', model: 'gemma', attempts: 2 })),
    postBlob: (path: string, options: { body: unknown }) => (posts.push({ path, body: options.body }), of({ body: new Blob(['png'], { type: 'image/png' }), contentType: 'image/png' })),
    ...over,
  } as unknown as SceneApi;
  return { api, posts };
}

describe('ServerBlenderScene', () => {
  it('has nothing stored: the description lives in the page', async () => {
    expect(await firstValueFrom(new ServerBlenderScene(fake().api).load())).toBeNull();
  });

  it('writes with no project: the idea, the length and the shape of the frame', async () => {
    const { api, posts } = fake();
    const out = await firstValueFrom(new ServerBlenderScene(api).write(context, 'a title', null));
    expect(posts).toEqual([{ path: '/api/blender/descriptions', body: { idea: 'a title', seconds: 6, aspect_ratio: '9:16' } }]);
    expect(out).toEqual({ description, resolved: description, provider: 'ollama', model: 'gemma', attempts: 2 });
  });

  it('changes a description by sending the one to change', async () => {
    const { api, posts } = fake();
    await firstValueFrom(new ServerBlenderScene(api).write(context, 'further away', description));
    expect(posts[0].body).toEqual({ idea: 'further away', seconds: 6, aspect_ratio: '9:16', description });
  });

  it('keeping a description only accepts it: the preview and the request check it', async () => {
    const { api, posts } = fake();
    expect(await firstValueFrom(new ServerBlenderScene(api).save(context, description))).toEqual({ description });
    expect(posts).toEqual([]);
  });

  it('draws the description of the body at a second, as a picture', async () => {
    const { api, posts } = fake();
    const png = await firstValueFrom(new ServerBlenderScene(api).preview(context, description, 2.5));
    expect(png.type).toBe('image/png');
    expect(posts).toEqual([{ path: '/api/blender/preview', body: { description, t: 2.5, seconds: 6, aspect_ratio: '9:16' } }]);
  });

  it('turns a refusal of the server into the status and the words the block reads', async () => {
    const port = new ServerBlenderScene(fake({ post: () => throwError(() => new ApiError(422, 'validation_failed', 'objects[0].id: repeated')) as never }).api);
    const e = await firstValueFrom(port.write(context, 'x', null)).catch((x) => x);
    expect(e).toBeInstanceOf(SceneFailed);
    expect([e.status, e.said]).toEqual([422, 'objects[0].id: repeated']);
    const noBlender = new ServerBlenderScene(fake({ postBlob: () => throwError(() => new ApiError(503, 'unavailable', 'Blender is not installed')) as never }).api);
    const p = await firstValueFrom(noBlender.preview(context, description, 1)).catch((x) => x);
    expect([p.status, p.said]).toEqual([503, 'Blender is not installed']);
  });
});
