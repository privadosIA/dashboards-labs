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
    delete: reply('delete'),
    getPage: (path: string, options?: { query?: Record<string, unknown> }) => {
      calls.push({ method: 'getPage', path, options: options as never });
      const answer = answers[`getPage ${path}`];
      if (answer instanceof Error) return throwError(() => answer);
      const items = (answer ?? []) as unknown[];
      return of({ items, total: items.length });
    },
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

  it('edits the cuts by hand with the op, the piece and the time in the server words, and reads the edited manifest', async () => {
    const edited = { folder: 'out/chop/lluvia 1_v1', wrote: ['002.mp4'], manifest: { ...MANIFEST, cut: { ...MANIFEST.cut, edited: true }, pieces: [{ n: 1, start: 0, end: 5, seconds: 5, frames: 125, lines: [] }, { n: 2, start: 5, end: 44.8, seconds: 39.8, frames: 995, cut: 'hand', snapped: true, lines: [] }] } };
    const { adapter, calls } = stub({ [`post ${BASE}/edit`]: edited });
    const chop = await firstValueFrom(adapter.editChop(SONG, { op: 'move', piece: 2, at: 5, noSnap: true }));
    expect(calls[0]).toEqual({ method: 'post', path: `${BASE}/edit`, options: { path: PATH, body: { op: 'move', piece: 2, at: 5, no_snap: true } } });
    expect(chop.edited).toBe(true);
    expect(chop.pieces[1]).toMatchObject({ start: 5, cut: 'hand', snapped: true });
    await firstValueFrom(adapter.editChop(SONG, { op: 'join', piece: 1 }));
    expect(calls[1].options?.body).toEqual({ op: 'join', piece: 1 });
    await firstValueFrom(adapter.editChop(SONG, { op: 'split', piece: 1, at: 3 }));
    expect(calls[2].options?.body).toEqual({ op: 'split', piece: 1, at: 3 });
  });

  it('corrects, deletes and adds the lines of a piece with the body in the server words, and reads `edited` and `lines_edited`', async () => {
    const line = { text: 'La lluvia', start: 1, end: 3, heard: 'yes', edited: true };
    const answer = { folder: 'out/chop/lluvia 1_v1', wrote: ['pieces.json', 'lines.json'], manifest: { ...MANIFEST, cut: { ...MANIFEST.cut, lines_edited: true }, pieces: [{ n: 1, start: 0, end: 5, seconds: 5, frames: 125, lines: [line] }] } };
    const { adapter, calls } = stub({ [`post ${BASE}/lines`]: answer });
    const chop = await firstValueFrom(adapter.editLines(SONG, { op: 'edit', piece: 1, line: 2, text: 'La lluvia' }));
    expect(calls[0]).toEqual({ method: 'post', path: `${BASE}/lines`, options: { path: PATH, body: { op: 'edit', piece: 1, line: 2, text: 'La lluvia' } } });
    expect(chop.linesEdited).toBe(true);
    expect(chop.edited).toBeUndefined();
    expect(chop.pieces[0].lines[0]).toMatchObject({ text: 'La lluvia', edited: true, heard: 'yes' });
    await firstValueFrom(adapter.editLines(SONG, { op: 'delete', piece: 2, line: 1 }));
    expect(calls[1].options?.body).toEqual({ op: 'delete', piece: 2, line: 1 });
    await firstValueFrom(adapter.editLines(SONG, { op: 'add', piece: 1, after: 0, text: 'Nueva' }));
    expect(calls[2].options?.body).toEqual({ op: 'add', piece: 1, after: 0, text: 'Nueva' });
    await firstValueFrom(adapter.editLines(SONG, { op: 'add', piece: 1, after: 1, text: 'Con tiempos', start: 2, end: 3.5 }));
    expect(calls[3].options?.body).toEqual({ op: 'add', piece: 1, after: 1, text: 'Con tiempos', start: 2, end: 3.5 });
  });

  it('keeps the words of a refused line edit', async () => {
    const { adapter } = stub({ [`post ${BASE}/lines`]: new ApiError(422, 'validation_failed', 'there is no room for a line after line 1: give its start and its end') });
    await expect(firstValueFrom(adapter.editLines(SONG, { op: 'add', piece: 1, after: 1, text: 'x' }))).rejects.toMatchObject({ kind: 'refused', status: 422, message: expect.stringContaining('give its start and its end') });
  });

  it('reads a chop that kept the cuts made by hand as edited, though the server does not say it (seen on the real server)', async () => {
    const kept = { folder: 'f', manifest: { ...MANIFEST, pieces: [{ n: 1, start: 0, end: 5, seconds: 5, frames: 125, cut: 'start', lines: [] }, { n: 2, start: 5, end: 44.8, seconds: 39.8, frames: 995, cut: 'hand', lines: [] }] } };
    const { adapter } = stub({ [`post ${BASE}`]: kept });
    expect((await firstValueFrom(adapter.chop(SONG, { keepEdits: true }))).edited).toBe(true);
    const plain = { folder: 'f', manifest: { ...MANIFEST, pieces: [{ n: 1, start: 0, end: 5, seconds: 5, frames: 125, cut: 'start', lines: [] }] } };
    const { adapter: other } = stub({ [`post ${BASE}`]: plain });
    expect((await firstValueFrom(other.chop(SONG, {}))).edited).toBeUndefined();
  });

  it('keeps the piece the chop reads its words from and what its cuts followed', async () => {
    const answer = { folder: 'f', words_piece: 'api-mm-1', manifest: { ...MANIFEST, cut: { ...MANIFEST.cut, by: 'song_map' } } };
    const { adapter } = stub({ [`post ${BASE}`]: answer });
    const chop = await firstValueFrom(adapter.chop(SONG, {}));
    expect(chop.wordsPiece).toBe('api-mm-1');
    expect(chop.cutBy).toBe('song_map');
    const { adapter: beats } = stub({ [`post ${BASE}`]: { folder: 'f', manifest: { ...MANIFEST, cut: { ...MANIFEST.cut, by: 'beats' } } } });
    const none = await firstValueFrom(beats.chop(SONG, {}));
    expect(none.wordsPiece).toBeUndefined();
    expect(none.cutBy).toBe('beats');
  });

  it('hears the words of the piece it is given, sending the separation only when it is not auto', async () => {
    const answer = { id: 'api-mm-1', song_map: { words_source: 'heard-voice' }, words_note: 'a note' };
    const { adapter, calls } = stub({ '/api/music-motion/pieces/{id}/transcribe': answer, 'post /api/music-motion/pieces/{id}/transcribe': answer });
    const heard = await firstValueFrom(adapter.hearWords(SONG, { piece: 'api-mm-1' }));
    expect(heard).toEqual({ piece: 'api-mm-1', source: 'heard-voice', note: 'a note' });
    expect(calls[0]).toEqual({ method: 'post', path: '/api/music-motion/pieces/{id}/transcribe', options: { path: { id: 'api-mm-1' } } });
    await firstValueFrom(adapter.hearWords(SONG, { piece: 'api-mm-1', separate: true }));
    expect(calls[1].options).toEqual({ path: { id: 'api-mm-1' }, body: { separate: true } });
    await firstValueFrom(adapter.hearWords(SONG, { piece: 'api-mm-1', separate: false }));
    expect(calls[2].options?.body).toEqual({ separate: false });
    await firstValueFrom(adapter.hearWords(SONG, { piece: 'api-mm-1', separate: 'auto' }));
    expect(calls[3].options).toEqual({ path: { id: 'api-mm-1' } });
  });

  it('finds the piece of the song when it is not given: the newest one whose words were heard, else the newest', async () => {
    const mine = (id: string, at: string) => ({ id, created_at: at, source: { project: SONG.project, track_id: SONG.track, variant: SONG.variant } });
    // the server answers the pieces of this song only, the newest first
    const list = [mine('newest-estimated', '2026-12-08'), mine('new-estimated', '2026-12-05'), mine('old-heard', '2026-12-01')];
    const read: Record<string, unknown> = {
      'get /api/music-motion/pieces/{id}': { id: 'x' },
      'getPage /api/music-motion/pieces': list,
      'post /api/music-motion/pieces/{id}/transcribe': { id: 'whatever', song_map: { words_source: 'heard' } },
    };
    // The read of each piece answers by its id: the stub answers by path, so a small override is used.
    const { adapter, calls } = stub(read);
    const api = (adapter as unknown as { api: { get: (path: string, o?: { path?: { id: string } }) => unknown } }).api;
    const get = api.get.bind(api);
    api.get = (path, o) => (path.endsWith('{id}') ? of({ id: o!.path!.id, song_map: { words_source: o!.path!.id === 'old-heard' ? 'heard-voice' : 'estimated' } }) : get(path, o));
    const heard = await firstValueFrom(adapter.hearWords(SONG));
    expect(calls.find((c) => c.path.endsWith('/transcribe'))?.options?.path).toEqual({ id: 'old-heard' });
    expect(heard.piece).toBe('whatever');
    api.get = (path, o) => (path.endsWith('{id}') ? of({ id: o!.path!.id, song_map: { words_source: 'estimated' } }) : get(path, o));
    await firstValueFrom(adapter.hearWords(SONG));
    expect(calls.filter((c) => c.path.endsWith('/transcribe')).at(-1)?.options?.path).toEqual({ id: 'newest-estimated' });
    expect(calls[0].options).toEqual({ query: { project: 'lluvia', track_id: 'lluvia 1', variant: 0, sort: '-created_at', limit: 5, offset: 0 } });
  });

  it('makes a piece of the song when it has none (it was deleted or never made), and hears the words of that one', async () => {
    const { adapter, calls } = stub({
      'getPage /api/music-motion/pieces': [],
      'post /api/music-motion/pieces': { id: 'api-mm-new' },
      'post /api/music-motion/pieces/{id}/transcribe': { id: 'api-mm-new', song_map: { words_source: 'heard' } },
    });
    const heard = await firstValueFrom(adapter.hearWords(SONG));
    expect(heard).toEqual({ piece: 'api-mm-new', made: true, source: 'heard' });
    const made = calls.find((c) => c.method === 'post' && c.path === '/api/music-motion/pieces');
    expect(made?.options).toEqual({ body: { project: SONG.project, track_id: SONG.track, variant: SONG.variant } });
    expect(calls.find((c) => c.path.endsWith('/transcribe'))?.options?.path).toEqual({ id: 'api-mm-new' });
  });

  it('does not make a piece when it is given one or the song already has one', async () => {
    const { adapter, calls } = stub({ 'post /api/music-motion/pieces/{id}/transcribe': { id: 'api-mm-1' } });
    const heard = await firstValueFrom(adapter.hearWords(SONG, { piece: 'api-mm-1' }));
    expect(heard.made).toBeUndefined();
    expect(calls.some((c) => c.method === 'post' && c.path === '/api/music-motion/pieces')).toBe(false);
  });

  it('keeps the server words when hearing is refused: 409 busy, 503 and 502 unavailable, 404 not found, 422 refused', async () => {
    for (const [status, kind] of [[409, 'busy'], [503, 'unavailable'], [502, 'unavailable'], [404, 'notFound'], [422, 'refused']] as const) {
      const { adapter } = stub({ 'post /api/music-motion/pieces/{id}/transcribe': new ApiError(status, 'unknown', `the server says ${status}`) });
      await expect(firstValueFrom(adapter.hearWords(SONG, { piece: 'p' }))).rejects.toMatchObject({ kind, status, message: `the server says ${status}` });
    }
  });

  it('builds the address of the sound of a piece under the chop folder, encoded, and gives it its ticket only when there is a way to', () => {
    const piece = { n: 2, start: 5, end: 10, seconds: 5, frames: 125, outro: false, doubtful: false, lines: [], audio: '002.wav' };
    const { adapter } = stub();
    expect(adapter.pieceAudio(SONG, piece)).toEqual({ url: 'http://server/api/projects/lluvia/artifacts/out/chop/lluvia%201_v1/002.wav' });
    const { adapter: ticketed } = stub({}, { withTicket: (url) => `${url}?ticket=abc` });
    expect(ticketed.pieceAudio({ ...SONG, variant: 2 }, piece)).toEqual({ url: 'http://server/api/projects/lluvia/artifacts/out/chop/lluvia%201_v3/002.wav?ticket=abc' });
    expect(adapter.pieceAudio(SONG, { ...piece, audio: undefined })).toBeNull();
  });

  it('keeps the name of the sound file of each piece', async () => {
    const answer = { folder: 'f', manifest: { ...MANIFEST, pieces: [{ n: 1, start: 0, end: 6, seconds: 6, frames: 150, audio: '001.wav', lines: [] }, { n: 2, start: 6, end: 12, seconds: 6, frames: 150, lines: [] }] } };
    const { adapter } = stub({ [`post ${BASE}`]: answer });
    const chop = await firstValueFrom(adapter.chop(SONG, {}));
    expect(chop.pieces.map((p) => p.audio)).toEqual(['001.wav', undefined]);
  });

  describe('the options a chop was made with, read from its manifest (seen on the real server)', () => {
    const piece = (n: number, seconds: number) => ({ n, start: (n - 1) * 6, end: (n - 1) * 6 + seconds, seconds, frames: Math.round(seconds * 25), lines: [] });
    const answer = (manifest: Record<string, unknown>) => ({ folder: 'f', manifest: { seconds: 70, fps: 25, size: '1280x720', container: 'mp4', audio_codec: 'aac', pieces: [piece(1, 6)], ...manifest } });
    const chopOf = async (manifest: Record<string, unknown>) => {
      const { adapter } = stub({ [`post ${BASE}`]: answer(manifest) });
      return firstValueFrom(adapter.chop(SONG, {}));
    };

    it('an automatic chop gives its way and its limits, the size, the frames and the sound', async () => {
      const chop = await chopOf({ cut: { by: 'song_map', way: 'auto', min_seconds: 4, max_seconds: 8 } });
      expect(chop.options).toEqual({ way: 'auto', minSeconds: 4, maxSeconds: 8, size: '1280x720', fps: 25, audio: 'aac' });
      expect(chop.inferred).toBeUndefined();
    });

    it('reads PCM from a mov, another size and other frames, and what was done with a silent end', async () => {
      const chop = await chopOf({ size: '1024x576', fps: 24, container: 'mov', audio_codec: 'pcm_s16le', cut: { way: 'auto', min_seconds: 3, max_seconds: 6, silence: { tail_seconds: 3.2, trimmed: false } } });
      expect(chop.options).toEqual({ way: 'auto', minSeconds: 3, maxSeconds: 6, size: '1024x576', fps: 24, audio: 'pcm', tail: 'outro' });
      const trimmed = await chopOf({ cut: { way: 'auto', min_seconds: 4, max_seconds: 8, silence: { tail_seconds: 3.2, trimmed: true } } });
      expect(trimmed.options?.tail).toBe('trim');
    });

    it('leaves out the limits for the ways that have none (the server says 0) and keeps the way', async () => {
      for (const way of ['line', 'section'] as const) {
        const chop = await chopOf({ cut: { way, min_seconds: 0, max_seconds: 0 } });
        expect(chop.options).toEqual({ way, size: '1280x720', fps: 25, audio: 'aac' });
      }
    });

    it('works out how many seconds a chop cut every so many was made with from the pieces, and says it did', async () => {
      const pieces = [...[1, 2, 3, 4, 5].map((n) => piece(n, 6)), piece(6, 4.3)];
      const chop = await chopOf({ cut: { way: 'fixed', min_seconds: 0, max_seconds: 0 }, pieces });
      expect(chop.options).toMatchObject({ way: 'fixed', everySeconds: 6 });
      expect(chop.inferred).toEqual(['everySeconds']);
      const handEdited = [piece(1, 6), piece(2, 6.2), piece(3, 5.84), piece(4, 6), piece(5, 6), piece(6, 6), piece(7, 2)];
      expect((await chopOf({ cut: { way: 'fixed' }, pieces: handEdited })).options?.everySeconds).toBe(6);
    });

    it('does not guess the length of a chop with too few pieces', async () => {
      const chop = await chopOf({ cut: { way: 'fixed' }, pieces: [piece(1, 6), piece(2, 6)] });
      expect(chop.options?.everySeconds).toBeUndefined();
      expect(chop.inferred).toBeUndefined();
    });

    it('has what it can when the manifest names no way', async () => {
      const chop = await chopOf({});
      expect(chop.options).toEqual({ size: '1280x720', fps: 25, audio: 'aac' });
    });
  });

  it('keeps the server words when an edit is refused: 422 as refused, 409 as busy, 404 as not found', async () => {
    for (const [status, kind] of [[422, 'refused'], [409, 'busy'], [404, 'notFound']] as const) {
      const { adapter } = stub({ [`post ${BASE}/edit`]: new ApiError(status, 'unknown', `the server says ${status}`) });
      await expect(firstValueFrom(adapter.editChop(SONG, { op: 'delete_cut', piece: 2 }))).rejects.toMatchObject({ kind, status, message: `the server says ${status}` });
    }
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

  it('draws with nothing new in the body when the person changed nothing, and with only what they changed otherwise', async () => {
    const { adapter, calls } = stub({ [`post ${BASE}/cast/{name}/reference`]: DIRECTION });
    await firstValueFrom(adapter.drawReference(SONG, 'Evan'));
    await firstValueFrom(adapter.drawReference(SONG, 'Evan', { model: 'ideogram-4.6-q4' }));
    await firstValueFrom(adapter.drawReference(SONG, 'Evan', { prompt: 'an octopus', model: 'ideogram-4.6-q4' }));
    await firstValueFrom(adapter.drawReference(SONG, 'Evan', { prompt: '' }));
    expect(calls.map((c) => c.options?.body)).toEqual([{}, { model: 'ideogram-4.6-q4' }, { prompt: 'an octopus', model: 'ideogram-4.6-q4' }, { prompt: '' }]);
  });

  it('lists the models that draw from a text, with the ones that cannot be used now marked, and none when the server does not say', async () => {
    const { adapter } = stub({
      'get /api/generation/options': {
        image_models: [
          { id: 'ideogram-4.6-q4', name: 'Ideogram 4.6 Q4', available: true, text_to_image: true, no_adult: true },
          { id: 'qwen', name: 'Qwen', available: false, reason: 'not installed', text_to_image: true },
          { id: 'edit-only', name: 'Edit only', available: true, text_to_image: false },
        ],
      },
    });
    expect(await firstValueFrom(adapter.castModels())).toEqual([
      { id: 'ideogram-4.6-q4', name: 'Ideogram 4.6 Q4', available: true, noAdult: true },
      { id: 'qwen', name: 'Qwen', available: false, reason: 'not installed', noAdult: false },
    ]);
    const broken = stub({ 'get /api/generation/options': new ApiError(503, 'unknown', 'down') });
    expect(await firstValueFrom(broken.adapter.castModels())).toEqual([]);
  });

  it('reads the picture with the token and shows it from an object address, since the server takes no ticket on that route', async () => {
    const { adapter } = stub();
    const before = URL.createObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:picture');
    try {
      expect(await firstValueFrom(adapter.referencePicture(SONG, 'Evan', 1))).toBe('blob:picture');
    } finally {
      URL.createObjectURL = before;
    }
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

  it('sends the card sharing of a run only when one is chosen, next to the cards', async () => {
    const { adapter, calls } = stub({ 'post /api/projects/{id}/runs': { run: { id: 'r1' } } });
    await firstValueFrom(adapter.startRun('clip', undefined, 'phase'));
    await firstValueFrom(adapter.startRun('clip', '0,1', 'scene'));
    await firstValueFrom(adapter.startRun('clip', '1', ''));
    expect(calls.map((c) => c.options)).toEqual([
      { path: { id: 'clip' }, body: { gpu_plan: 'phase' } },
      { path: { id: 'clip' }, body: { gpu: '0,1', gpu_plan: 'scene' } },
      { path: { id: 'clip' }, body: { gpu: '1' } },
    ]);
  });

  it('reads the plan of the cards, asking for the mode only when one is chosen', async () => {
    const answer = {
      gpu: '1,0',
      gpu_plan: 'auto',
      plan: { mode: 'phase', cards: ['1', '0'], animate: ['1'], reason: 'RAM lets one video run', warnings: ['careful'] },
      cards: [
        { index: 0, total_vram_mb: 12282, free_vram_mb: 11000, speed_factor: 1.3, busy: false },
        { index: 1, total_vram_mb: 16311, free_vram_mb: 15000, busy: true },
      ],
    };
    const { adapter, calls } = stub({ 'get /api/projects/{id}/gpu-plan': answer });
    const plan = await firstValueFrom(adapter.gpuPlan('clip'));
    expect(calls[0].options).toEqual({ path: { id: 'clip' } });
    expect(plan).toEqual({
      mode: 'phase',
      cards: ['1', '0'],
      animate: ['1'],
      reason: 'RAM lets one video run',
      warnings: ['careful'],
      gpu: '1,0',
      cardStates: [
        { index: 0, totalVramMb: 12282, freeVramMb: 11000, speedFactor: 1.3, busy: false },
        { index: 1, totalVramMb: 16311, freeVramMb: 15000, busy: true },
      ],
    });
    await firstValueFrom(adapter.gpuPlan('clip', 'single'));
    expect(calls[1].options).toEqual({ path: { id: 'clip' }, query: { gpu_plan: 'single' } });
  });

  it('gives no plan when the server has none, errs, or names a mode it does not know', async () => {
    const { adapter } = stub({ 'get /api/projects/{id}/gpu-plan': new ApiError(404, 'not_found', 'no route') });
    expect(await firstValueFrom(adapter.gpuPlan('clip'))).toBeNull();
    const odd = stub({ 'get /api/projects/{id}/gpu-plan': { plan: { mode: 'sideways' } } });
    expect(await firstValueFrom(odd.adapter.gpuPlan('clip'))).toBeNull();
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

  it('asks the server for the pieces made from the song and puts the clips in one', async () => {
    const { adapter, calls } = stub({
      'getPage /api/music-motion/pieces': [{ id: 'a', title: 'A' }],
    });
    expect(await firstValueFrom(adapter.piecesOf(SONG))).toEqual([{ id: 'a', title: 'A' }]);
    expect(calls[0].options).toEqual({ query: { project: 'lluvia', track_id: 'lluvia 1', variant: 0, limit: 200, offset: 0, sort: '-created_at' } });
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

  describe('the videoclips of a song', () => {
    it('reads one page filtered by the song, with the search and the sort, and maps each piece', async () => {
      const { adapter, calls } = stub({
        'getPage /api/music-motion/pieces': [
          { id: 'a', title: 'Run', state: 'done', progress: 100, created_at: '2026-12-01T10:00:00Z', video: '/v/a.mp4', size_bytes: 5 },
          { id: 'b', state: 'strange' },
        ],
      });
      const page = await firstValueFrom(adapter.videoclips(SONG, { limit: 10, offset: 20, q: 'run', sort: 'title' }));
      expect(calls[0].options).toEqual({ query: { project: 'lluvia', track_id: 'lluvia 1', variant: 0, limit: 10, offset: 20, q: 'run', sort: 'title' } });
      expect(page.total).toBe(2);
      expect(page.items[0]).toEqual({ id: 'a', title: 'Run', state: 'done', progress: 100, createdAt: Date.parse('2026-12-01T10:00:00Z'), video: '/v/a.mp4', sizeBytes: 5 });
      expect(page.items[1]).toEqual({ id: 'b', title: 'b', state: 'draft', progress: 0, createdAt: 0 });
    });

    it('asks the counts of the song by state under the search', async () => {
      const { adapter, calls } = stub({ 'get /api/music-motion/pieces/counts': { draft: 1, queued: 0, running: 2, done: 3, failed: 0, total: 6 } });
      expect(await firstValueFrom(adapter.videoclipCounts(SONG, 'run'))).toEqual({ draft: 1, queued: 0, running: 2, done: 3, failed: 0, total: 6 });
      expect(calls[0]).toMatchObject({ method: 'get', path: '/api/music-motion/pieces/counts', options: { query: { project: 'lluvia', track_id: 'lluvia 1', variant: 0, q: 'run' } } });
    });

    it('sends the state filter of a page', async () => {
      const { adapter, calls } = stub({ 'getPage /api/music-motion/pieces': [] });
      await firstValueFrom(adapter.videoclips(SONG, { limit: 10, offset: 0, state: 'failed' }));
      expect(calls[0].options).toEqual({ query: { project: 'lluvia', track_id: 'lluvia 1', variant: 0, limit: 10, offset: 0, state: 'failed' } });
    });

    it('makes one more piece from the song and answers it', async () => {
      const { adapter, calls } = stub({ 'post /api/music-motion/pieces': { id: 'n', state: 'draft' } });
      const made = await firstValueFrom(adapter.makeVideoclip(SONG));
      expect(calls[0]).toMatchObject({ method: 'post', path: '/api/music-motion/pieces', options: { body: { project: 'lluvia', track_id: 'lluvia 1', variant: 0 } } });
      expect(made.id).toBe('n');
    });

    it('deletes a piece, takes a piece already gone as deleted, and says when the run did not stop', async () => {
      const ok = stub();
      await firstValueFrom(ok.adapter.deleteVideoclip('a'));
      expect(ok.calls[0]).toMatchObject({ method: 'delete', path: '/api/music-motion/pieces/{id}', options: { path: { id: 'a' } } });
      const gone = stub({ 'delete /api/music-motion/pieces/{id}': new ApiError(404, 'not_found', 'no') });
      await expect(firstValueFrom(gone.adapter.deleteVideoclip('a'))).resolves.toBeUndefined();
      const busy = stub({ 'delete /api/music-motion/pieces/{id}': new ApiError(409, 'conflict', 'the run did not stop in time; try again') });
      await expect(firstValueFrom(busy.adapter.deleteVideoclip('a'))).rejects.toMatchObject({ kind: 'busy', message: 'the run did not stop in time; try again' });
    });

    it('tells a piece that lost its song (409 with its reason) from a busy one', async () => {
      const lost = stub({ 'post /api/music-motion/pieces/{id}/transcribe': new ApiError(409, 'conflict', 'the piece no longer has its song (song.mp3)', 'piece_song_missing') });
      await expect(firstValueFrom(lost.adapter.hearWords(SONG, { piece: 'a' }))).rejects.toMatchObject({ kind: 'songLost', message: 'the piece no longer has its song (song.mp3)', piece: 'a' });
    });
  });
});

describe('the projects that can be the base of a videoclip', () => {
  it('keep the kind story the server gives a project, and no other kind, and leave out the projects of the generation API and those made from a song', async () => {
    const { adapter } = stub({
      'get /api/projects': [
        { id: 'plain', name: 'plain', mode: 'video', scene_count: 1, client: 'dashboard-full' },
        { id: 'film', name: 'film', mode: 'video', scene_count: 4, kind: 'story' },
        { id: 'api-gen-1', name: 'api-gen-1', mode: 'video', scene_count: 1, kind: 'generation' },
        { id: 'made', name: 'made', mode: 'video', scene_count: 1, song: { project: 'a' } },
      ],
    });
    const list = await firstValueFrom(adapter.candidateProjects());
    expect(list).toEqual([
      { id: 'plain', name: 'plain', sceneCount: 1, client: 'dashboard-full' },
      { id: 'film', name: 'film', sceneCount: 4, kind: 'story' },
    ]);
  });
});
