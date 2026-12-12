import { AnimationFailure } from '@lab/animation-core';
import { ApiError } from '@lab/api-client';
import { firstValueFrom, of, throwError } from 'rxjs';

import { ServerAnimation, type AnimationApi } from './server.adapter';

interface Call {
  method: string;
  path: string;
  options?: { path?: Record<string, string>; body?: unknown };
}

/** An API that records the calls and answers what the spec says; a `fail` is what the next call is refused with. */
class Api {
  calls: Call[] = [];
  fail?: ApiError;
  answer: unknown = {};
  private call(method: string, path: string, options?: Call['options']) {
    this.calls.push({ method, path, options });
    return this.fail ? throwError(() => this.fail) : of(this.answer);
  }
  get = ((path: string, options?: Call['options']) => this.call('get', path, options)) as unknown as AnimationApi['get'];
  post = ((path: string, options?: Call['options']) => this.call('post', path, options)) as unknown as AnimationApi['post'];
  put = ((path: string, options?: Call['options']) => this.call('put', path, options)) as unknown as AnimationApi['put'];
  delete = ((path: string, options?: Call['options']) => this.call('delete', path, options)) as unknown as AnimationApi['delete'];
}

describe('ServerAnimation: the models of a piece', () => {
  let api: Api;
  let port: ServerAnimation;
  beforeEach(() => {
    api = new Api();
    port = new ServerAnimation(api as unknown as AnimationApi, { pollMs: 1 });
  });

  it('lists the files of a piece with what was read of each model', async () => {
    api.answer = { models: [{ name: 'hero.glb', kind: 'model', size: 9, clips: ['idle'], triangles: 940, needs: ['skin.png'] }, { name: 'skin.png', kind: 'picture', size: 3 }] };
    expect(await firstValueFrom(port.pieceModels('p1'))).toEqual([
      { name: 'hero.glb', kind: 'model', size: 9, clips: ['idle'], triangles: 940, needs: ['skin.png'] },
      { name: 'skin.png', kind: 'picture', size: 3 },
    ]);
    expect(api.calls[0]).toMatchObject({ method: 'get', path: '/api/music-motion/pieces/{id}/models', options: { path: { id: 'p1' } } });
  });

  it('keeps a file as it is (the body is the file), removes one, and copies a model from the library', async () => {
    const file = new Blob(['glTF']);
    await firstValueFrom(port.uploadPieceModel('p1', 'hero.glb', file));
    expect(api.calls.at(-1)).toMatchObject({ method: 'put', path: '/api/music-motion/pieces/{id}/models/{name}', options: { path: { id: 'p1', name: 'hero.glb' }, body: file } });
    await firstValueFrom(port.deletePieceModel('p1', 'hero.glb'));
    expect(api.calls.at(-1)).toMatchObject({ method: 'delete', path: '/api/music-motion/pieces/{id}/models/{name}', options: { path: { id: 'p1', name: 'hero.glb' } } });
    api.answer = { name: 'pizza.glb', pictures: ['kenney-food-kit--colormap.png'] };
    expect(await firstValueFrom(port.addPieceModel('p1', 'kenney-food-kit/pizza', 'pizza.glb'))).toEqual({ name: 'pizza.glb', pictures: ['kenney-food-kit--colormap.png'] });
    expect(api.calls.at(-1)).toMatchObject({ method: 'post', path: '/api/music-motion/pieces/{id}/models', options: { path: { id: 'p1' }, body: { from: 'kenney-food-kit/pizza', name: 'pizza.glb' } } });
    await firstValueFrom(port.addPieceModel('p1', 'kenney-food-kit/pizza'));
    expect(api.calls.at(-1)?.options?.body).toEqual({ from: 'kenney-food-kit/pizza' });
  });

  it('turns the server’s refusals into the failure the screen reads, with its words', async () => {
    for (const [status, kind] of [[400, 'refused'], [404, 'missing'], [409, 'busy'], [503, 'unavailable']] as const) {
      api.fail = new ApiError(status, 'unknown', `refused with ${status}`);
      const error = await firstValueFrom(port.deletePieceModel('p1', 'hero.glb')).catch((e) => e);
      expect(error).toBeInstanceOf(AnimationFailure);
      expect([error.kind, error.reason]).toEqual([kind, `refused with ${status}`]);
    }
  });
});
