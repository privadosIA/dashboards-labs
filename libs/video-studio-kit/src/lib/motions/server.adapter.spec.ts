import { ApiError, type components } from '@lab/api-client';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';

import { motionPortBehaviour } from './port-behaviour';
import { ServerMotionLibrary, type MotionApi } from './server.adapter';
import { MotionRefused, MotionsUnreadable } from './validate';

type Motion = components['schemas']['Motion'];

/** A server in a few lines: a motion is processing for its first two reads and then ready. */
class FakeApi {
  store: Motion[] = [];
  calls: { method: string; path: string; form?: FormData; options?: unknown }[] = [];
  nextId = 1;
  reads = 0;
  listFails?: ApiError;
  refuse?: ApiError;
  patchFails?: ApiError;

  get = ((path: string): Observable<Motion[]> => {
    this.calls.push({ method: 'get', path });
    if (this.listFails) return throwError(() => this.listFails);
    this.reads++;
    return of(this.store.map((m) => (m.state === 'processing' && this.reads > 1 ? { ...m, state: 'ready' as const } : m)));
  }) as unknown as MotionApi['get'];

  postForm = ((path: string, form: FormData): Observable<Motion> => {
    this.calls.push({ method: 'post', path, form });
    if (this.refuse) return throwError(() => this.refuse);
    const request = JSON.parse(String(form.get('request')));
    const made: Motion = { id: `m${this.nextId++}`, title: request.title ?? 'walk', tags: request.tags ?? [], duration: 6, people: 1, state: 'processing', preview: `/api/motions/m${this.nextId - 1}/preview` };
    this.store.unshift(made);
    return of(made);
  }) as unknown as MotionApi['postForm'];

  patch = ((path: string, options: { path: { id: string }; body: { title?: string; tags?: string[] } }): Observable<Motion> => {
    this.calls.push({ method: 'patch', path, options });
    if (this.patchFails) return throwError(() => this.patchFails);
    const at = this.store.findIndex((m) => m.id === options.path.id);
    if (at < 0) return throwError(() => new ApiError(404, 'not_found', 'motion not found'));
    this.store[at] = { ...this.store[at], ...options.body };
    return of(this.store[at]);
  }) as unknown as MotionApi['patch'];

  delete = ((path: string, options: { path: { id: string } }) => {
    this.calls.push({ method: 'delete', path, options });
    this.store = this.store.filter((m) => m.id !== options.path.id);
    return of(undefined);
  }) as unknown as MotionApi['delete'];

  urlOf = (a: string) => `http://server${a}`;
}

const video = { name: 'walk.mp4', blob: new Blob(['x']) };
const setup = () => {
  const api = new FakeApi();
  return { api, port: new ServerMotionLibrary(api as unknown as MotionApi, { pollMs: 1 }) };
};

motionPortBehaviour('ServerMotionLibrary', () => setup().port);

describe('ServerMotionLibrary', () => {
  it('sends the video and the title and tags in one multipart request', async () => {
    const { api, port } = setup();
    await firstValueFrom(port.add({ video, title: 'Walk', tags: ['walk', 'slow'] }));
    const post = api.calls.find((c) => c.method === 'post')!;
    expect(post.path).toBe('/api/motions');
    expect(JSON.parse(String(post.form!.get('request')))).toEqual({ title: 'Walk', tags: ['walk', 'slow'] });
    expect((post.form!.get('video') as File).name).toBe('walk.mp4');
  });

  it('sends an address as `source` and no video part', async () => {
    const { api, port } = setup();
    await firstValueFrom(port.add({ source: ' https://example.com/dance.mp4 ', title: 'Dance' }));
    const post = api.calls.find((c) => c.method === 'post')!;
    expect(JSON.parse(String(post.form!.get('request')))).toEqual({ title: 'Dance', source: 'https://example.com/dance.mp4' });
    expect(post.form!.has('video')).toBe(false);
  });

  it('gives the preview an address the page can open', async () => {
    const { port } = setup();
    const added = await firstValueFrom(port.add({ video }));
    expect(added.preview).toBe('http://server/api/motions/m1/preview');
  });

  it('turns the server\'s 422 and 503 into a refusal with its reason, and adds nothing', async () => {
    const { api, port } = setup();
    for (const status of [422, 503]) {
      api.refuse = new ApiError(status, status === 422 ? 'validation_failed' : 'unavailable', 'nobody appears in the video');
      const error = await firstValueFrom(port.add({ video })).catch((e) => e);
      expect(error).toBeInstanceOf(MotionRefused);
      expect(error.message).toBe('nobody appears in the video');
    }
    expect(api.store).toEqual([]);
  });

  it('says the library could not be read instead of showing it empty', async () => {
    const { api, port } = setup();
    api.listFails = new ApiError(0, 'unknown', 'no answer');
    await expect(firstValueFrom(port.list())).rejects.toBeInstanceOf(MotionsUnreadable);
  });

  it('removes through the server', async () => {
    const { api, port } = setup();
    const added = await firstValueFrom(port.add({ video }));
    await firstValueFrom(port.remove(added.id));
    expect(api.calls.at(-1)).toMatchObject({ method: 'delete', path: '/api/motions/{id}', options: { path: { id: added.id } } });
  });

  describe('changing a motion', () => {
    it('sends only the title when only the title is given, and only the tags when only the tags are given', async () => {
      const { api, port } = setup();
      const added = await firstValueFrom(port.add({ video, title: 'Wlak', tags: ['walk'] }));
      await firstValueFrom(port.update(added.id, { title: 'Walk' }));
      expect(api.calls.at(-1)).toMatchObject({ method: 'patch', path: '/api/motions/{id}', options: { path: { id: added.id }, body: { title: 'Walk' } } });
      expect((api.calls.at(-1)!.options as { body: object }).body).not.toHaveProperty('tags');
      await firstValueFrom(port.update(added.id, { tags: ['walk', 'slow'] }));
      expect((api.calls.at(-1)!.options as { body: object }).body).toEqual({ tags: ['walk', 'slow'] });
    });

    it('puts the server\'s answer in the list at once, without waiting for the next read', async () => {
      const { api, port } = setup();
      const seen: string[] = [];
      port.list().subscribe((l) => seen.push(l.map((m) => m.title).join()));
      const added = await firstValueFrom(port.add({ video, title: 'Wlak' }));
      const reads = api.reads;
      await firstValueFrom(port.update(added.id, { title: 'Walk' }));
      expect(seen.at(-1)).toBe('Walk');
      expect(api.reads).toBe(reads);
    });

    it('sends nothing when it is over the limits', async () => {
      const { api, port } = setup();
      const added = await firstValueFrom(port.add({ video }));
      await expect(firstValueFrom(port.update(added.id, { title: 'x'.repeat(121) }))).rejects.toBeInstanceOf(MotionRefused);
      expect(api.calls.filter((c) => c.method === 'patch')).toHaveLength(0);
    });

    it('turns a 400 into a refusal with the server\'s reason', async () => {
      const { api, port } = setup();
      const added = await firstValueFrom(port.add({ video }));
      api.patchFails = new ApiError(400, 'invalid_request', 'duration: cannot be changed');
      const error = await firstValueFrom(port.update(added.id, { title: 'x' })).catch((e) => e);
      expect(error).toBeInstanceOf(MotionRefused);
      expect(error.message).toBe('duration: cannot be changed');
    });

    it('passes a 404 on and reads the list again so the screen matches the server', async () => {
      const { api, port } = setup();
      const added = await firstValueFrom(port.add({ video }));
      api.store = [];
      const reads = api.reads;
      const error = await firstValueFrom(port.update(added.id, { title: 'x' })).catch((e) => e);
      expect(error).toBeInstanceOf(ApiError);
      expect(error.status).toBe(404);
      expect(api.reads).toBeGreaterThan(reads);
      expect(await firstValueFrom(port.list())).toEqual([]);
    });
  });
});
