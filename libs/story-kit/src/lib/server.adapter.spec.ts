import { ApiError } from '@lab/api-client';
import { firstValueFrom, of, throwError, type Observable } from 'rxjs';

import type { Beat, Treatment } from './model';
import { StoryFailed } from './port';
import { ServerStory, failure, type StoryApi } from './server.adapter';
import { toStory } from './server.mapping';
import treatment from './fixtures/story-treatment.json';
import voices from './fixtures/story-voices.json';
import film from './fixtures/story-film.json';

const BASE = '/api/projects/{id}/story';

/** The API client with each call recorded and the answer chosen by the test. */
function stub(answers: Record<string, unknown> = {}) {
  const calls: { method: string; path: string; options: { path?: Record<string, unknown>; body?: unknown } | undefined }[] = [];
  const reply = (method: string) => (path: string, options?: { path?: Record<string, unknown>; body?: unknown }) => {
    calls.push({ method, path, options });
    const answer = answers[`${method} ${path}`];
    return answer instanceof Error ? throwError(() => answer) : of(answer ?? { next: 'story' });
  };
  const api = {
    get: reply('get'),
    post: reply('post'),
    put: reply('put'),
    delete: reply('delete'),
    urlOf: (a: string) => `http://veritmo.test${a}`,
    postBlob: (path: string, options?: { body?: unknown }) => {
      calls.push({ method: 'postBlob', path, options });
      const answer = answers[`postBlob ${path}`];
      return answer instanceof Error ? throwError(() => answer) : of({ body: new Blob(['RIFF'], { type: 'audio/wav' }), contentType: 'audio/wav' });
    },
    getBlobAt: (address: string) => {
      calls.push({ method: 'blob', path: address, options: undefined });
      const answer = answers[`blob ${address}`];
      return answer instanceof Error ? throwError(() => answer) : of({ body: new Blob(['png bytes'], { type: 'image/png' }), contentType: 'image/png' });
    },
  } as unknown as StoryApi;
  return { story: new ServerStory(api), calls };
}

const only = (calls: ReturnType<typeof stub>['calls']) => {
  expect(calls).toHaveLength(1);
  return calls[0];
};

describe('ServerStory: each operation is one route', () => {
  it('reads the story and answers it mapped', async () => {
    const { story, calls } = stub({ [`get ${BASE}`]: treatment });
    const s = await firstValueFrom(story.load('mar'));
    expect(only(calls)).toEqual({ method: 'get', path: BASE, options: { path: { id: 'mar' } } });
    expect(s.next).toBe('approve-treatment');
    expect(s.treatment?.cast).toHaveLength(2);
  });

  it('throws the story away with one DELETE and answers nothing', async () => {
    const { story, calls } = stub({ [`delete ${BASE}`]: undefined });
    await expect(firstValueFrom(story.deleteStory('mar'))).resolves.toBeUndefined();
    expect(only(calls)).toEqual({ method: 'delete', path: BASE, options: { path: { id: 'mar' } } });
  });

  it('gives the story with only what was asked', async () => {
    const { story, calls } = stub();
    await firstValueFrom(story.give('mar', { text: 'Luna goes to the pier.', mode: 'timed', seconds: 60, language: 'es' }));
    expect(only(calls)).toMatchObject({ method: 'post', path: BASE, options: { body: { text: 'Luna goes to the pier.', mode: 'timed', seconds: 60, language: 'es' } } });
    const { story: s2, calls: c2 } = stub();
    await firstValueFrom(s2.give('mar', { text: 'x', mode: 'narrative', language: 'en', idea: 'the letter', provider: 'ollama', model: 'qwen' }));
    expect(only(c2).options?.body).toEqual({ text: 'x', mode: 'narrative', language: 'en', idea: 'the letter', provider: 'ollama', model: 'qwen' });
  });

  it('saves the treatment whole, with what the person approved', async () => {
    const { story, calls } = stub();
    const t = toStory(treatment).treatment as Treatment;
    await firstValueFrom(story.saveTreatment('mar', { ...t, approved: true }));
    const c = only(calls);
    expect([c.method, c.path]).toEqual(['put', `${BASE}/treatment`]);
    expect(c.options?.body).toMatchObject({ approved: true, logline: 'Two siblings find a letter and walk to the pier.', genders: { Luna: 'female', Teo: 'male' } });
  });

  it('has the beats written, with the writer only when one was chosen', async () => {
    const { story, calls } = stub();
    await firstValueFrom(story.writeBeats('mar'));
    await firstValueFrom(story.writeBeats('mar', { provider: 'ollama', model: 'qwen' }));
    expect(calls.map((c) => [c.method, c.path, c.options?.body])).toEqual([['post', `${BASE}/beats`, {}], ['post', `${BASE}/beats`, { provider: 'ollama', model: 'qwen' }]]);
  });

  it('saves the beats, and approves them only when told', async () => {
    const { story, calls } = stub();
    const beat: Beat = { action: 'a', place: 0, who: ['Luna'], lines: [{ who: 'Luna', text: 'Hola' }], seconds: null, review: ['not sent'], extra: {} };
    await firstValueFrom(story.saveBeats('mar', [beat]));
    await firstValueFrom(story.saveBeats('mar', [beat], true));
    expect(calls.map((c) => [c.method, c.path, c.options?.body])).toEqual([
      ['put', `${BASE}/beats`, { beats: [{ action: 'a', place: 0, who: ['Luna'], lines: [{ who: 'Luna', text: 'Hola' }] }] }],
      ['put', `${BASE}/beats`, { beats: [{ action: 'a', place: 0, who: ['Luna'], lines: [{ who: 'Luna', text: 'Hola' }] }], approved: true }],
    ]);
  });

  it('reads, gives and saves the voices, and answers the voices and not the story', async () => {
    const { story, calls } = stub({ [`get ${BASE}/voices`]: voices, [`post ${BASE}/voices`]: voices, [`put ${BASE}/voices`]: voices });
    expect((await firstValueFrom(story.loadVoices('mar'))).members[0].name).toBe('Luna');
    expect((await firstValueFrom(story.giveVoices('mar'))).members).toHaveLength(2);
    await firstValueFrom(story.saveVoices('mar', { Luna: { voice: 'voices/a.onnx', speaker: 2 }, Teo: { voice: 'voices/b.onnx' } }));
    expect(calls.map((c) => [c.method, c.path])).toEqual([['get', `${BASE}/voices`], ['post', `${BASE}/voices`], ['put', `${BASE}/voices`]]);
    expect(calls[0].options?.body).toBeUndefined();
    expect(calls[2].options?.body).toEqual({ voices: { Luna: { voice: 'voices/a.onnx', speaker: 2 }, Teo: { voice: 'voices/b.onnx' } } });
  });

  it('draws a reference for a member whose name has a space and an accent, sending only what was chosen', async () => {
    const { story, calls } = stub();
    await firstValueFrom(story.drawReference('mar', 'Zoé Luna'));
    await firstValueFrom(story.drawReference('mar', 'Zoé Luna', { prompt: 'a girl', seed: 7, model: 'flux' }));
    expect(calls.map((c) => [c.method, c.path, c.options])).toEqual([
      ['post', `${BASE}/cast/{name}/reference`, { path: { id: 'mar', name: 'Zoé Luna' }, body: {} }],
      ['post', `${BASE}/cast/{name}/reference`, { path: { id: 'mar', name: 'Zoé Luna' }, body: { prompt: 'a girl', seed: 7, model: 'flux' } }],
    ]);
  });

  it('makes the costumes and approves the cast', async () => {
    const { story, calls } = stub();
    await firstValueFrom(story.makeCostumes('mar'));
    await firstValueFrom(story.approveCast('mar'));
    expect(calls.map((c) => [c.method, c.path, c.options])).toEqual([['post', `${BASE}/costumes`, { path: { id: 'mar' } }], ['post', `${BASE}/cast/approve`, { path: { id: 'mar' } }]]);
  });

  it('writes the prompts, all, the missing or the ones with a review, saves one and rewrites one', async () => {
    const { story, calls } = stub();
    await firstValueFrom(story.writePrompts('mar'));
    await firstValueFrom(story.writePrompts('mar', { onlyReview: true }));
    await firstValueFrom(story.writePrompts('mar', { onlyMissing: true, provider: 'ollama' }));
    await firstValueFrom(story.savePrompt('mar', 'b01-2', { imagePrompt: 'i', videoPrompt: 'v', camera: 'static', shotSize: 'close', cast: ['Luna'] }));
    await firstValueFrom(story.rewritePrompt('mar', 'b01-2', 'closer on her face'));
    expect(calls.map((c) => [c.method, c.path, c.options?.path?.['scene'], c.options?.body])).toEqual([
      ['post', `${BASE}/prompts`, undefined, {}],
      ['post', `${BASE}/prompts`, undefined, { only_review: true }],
      ['post', `${BASE}/prompts`, undefined, { only_missing: true, provider: 'ollama' }],
      ['put', `${BASE}/prompts/{scene}`, 'b01-2', { image_prompt: 'i', video_prompt: 'v', camera: 'static', shot_size: 'close', cast: ['Luna'] }],
      ['post', `${BASE}/prompts/{scene}/rewrite`, 'b01-2', { instruction: 'closer on her face' }],
    ]);
  });

  it('chooses the score in each of its four ways', async () => {
    const { story, calls } = stub();
    await firstValueFrom(story.chooseScore('mar', { generate: true }));
    await firstValueFrom(story.chooseScore('mar', { project: 'canciones', track: 't1', variant: 1 }));
    await firstValueFrom(story.chooseScore('mar', { file: 'sources/music.mp3' }));
    await firstValueFrom(story.chooseScore('mar', { none: true }));
    expect(calls.every((c) => c.method === 'post' && c.path === `${BASE}/score`)).toBe(true);
    expect(calls.map((c) => c.options?.body)).toEqual([{ generate: true }, { project: 'canciones', track: 't1', variant: 1 }, { file: 'sources/music.mp3' }, { none: true }]);
  });
});

describe('ServerStory: making the film', () => {
  it('sends nothing about who speaks when it was not chosen, so the server uses the voices of the cast', async () => {
    const { story, calls } = stub({ [`post ${BASE}/project`]: film });
    const f = await firstValueFrom(story.makeFilm('mar'));
    const c = only(calls);
    expect([c.method, c.path, c.options]).toEqual(['post', `${BASE}/project`, { path: { id: 'mar' }, body: {} }]);
    expect(f.scenes).toBe(3);
  });

  it('sends speech: "model" when the video model is to say the lines, and "voices" when that was chosen', async () => {
    const { story, calls } = stub();
    await firstValueFrom(story.makeFilm('mar', { speech: 'model' }));
    await firstValueFrom(story.makeFilm('mar', { speech: 'voices' }));
    expect(calls.map((c) => c.options?.body)).toEqual([{ speech: 'model' }, { speech: 'voices' }]);
  });

  it('sends the dry run and every other choice with the server\'s names', async () => {
    const { story, calls } = stub();
    await firstValueFrom(story.makeFilm('mar', { dryRun: true, subtitles: true, lipsync: false, speech: 'voices', imageModel: 'flux-kontext', retouchEngine: 'qwen' }));
    expect(only(calls).options?.body).toEqual({ dry_run: true, subtitles: true, lipsync: false, speech: 'voices', image_model: 'flux-kontext', retouch_engine: 'qwen' });
  });
});

describe('ServerStory: pictures', () => {
  const picture = (type: string, bytes = 4) => new Blob([new Uint8Array(bytes)], { type });

  it('sends the file as the body of the reference of the member', async () => {
    const { story, calls } = stub();
    const file = picture('image/webp');
    await firstValueFrom(story.uploadReference('mar', 'Luna', file));
    expect(only(calls)).toEqual({ method: 'put', path: `${BASE}/cast/{name}/reference`, options: { path: { id: 'mar', name: 'Luna' }, body: file } });
  });

  it('refuses before sending a file that is not a picture of those types', async () => {
    const { story, calls } = stub();
    await expect(firstValueFrom(story.uploadReference('mar', 'Luna', picture('application/pdf')))).rejects.toMatchObject({ kind: 'refused' });
    await expect(firstValueFrom(story.uploadReference('mar', 'Luna', picture('image/gif')))).rejects.toBeInstanceOf(StoryFailed);
    expect(calls).toEqual([]);
  });

  it('refuses before sending a file over 10 MB', async () => {
    const { story, calls } = stub();
    await expect(firstValueFrom(story.uploadReference('mar', 'Luna', picture('image/png', 11 * 1024 * 1024)))).rejects.toMatchObject({ kind: 'tooBig' });
    expect(calls).toEqual([]);
  });

  describe('the pictures and the models', () => {
    const made: Blob[] = [];
    beforeEach(() => {
      made.length = 0;
      vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => (made.push(blob as Blob), `blob:picture-${made.length}`));
    });
    afterEach(() => vi.restoreAllMocks());

    it('reads the reference of a member with the token and answers an address to show, with the name encoded and the version asked', async () => {
      const { story, calls } = stub();
      expect(await firstValueFrom(story.referencePicture('mar azul', 'Zoé Luna', 3))).toBe('blob:picture-1');
      expect(await firstValueFrom(story.referencePicture('mar', 'Luna'))).toBe('blob:picture-2');
      expect(calls.map((c) => [c.method, c.path])).toEqual([
        ['blob', '/api/projects/mar%20azul/story/cast/Zo%C3%A9%20Luna/reference?v=3'],
        ['blob', '/api/projects/mar/story/cast/Luna/reference'],
      ]);
      expect(await made[0].text()).toBe('png bytes');
    });

    it('reads the picture of a costume by the file the treatment names', async () => {
      const { story, calls } = stub();
      expect(await firstValueFrom(story.costumePicture('mar', 'costume luna.png'))).toBe('blob:picture-1');
      expect(only(calls)).toMatchObject({ method: 'blob', path: '/api/projects/mar/story/costumes/costume%20luna.png' });
    });

    it('fails with the kind missing when the server has no such picture, and keeps its sentence', async () => {
      const gone = new ApiError(404, 'not_found', 'no such costume picture');
      const { story } = stub({ 'blob /api/projects/mar/story/costumes/x.png': gone });
      const error = await firstValueFrom(story.costumePicture('mar', 'x.png')).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(StoryFailed);
      expect(error).toMatchObject({ kind: 'missing', status: 404, message: 'no such costume picture' });
    });

    it('lists the image models that draw from a text, with the ones that cannot run marked, and none when the options cannot be read', async () => {
      const options = {
        image_models: [
          { id: 'flux', name: 'FLUX', available: true, text_to_image: true },
          { id: 'sdxl', available: false, reason: 'not installed', text_to_image: true, no_adult: true },
          { id: 'kontext', name: 'Kontext', available: true, text_to_image: false },
        ],
      };
      const { story, calls } = stub({ 'get /api/generation/options': options });
      expect(await firstValueFrom(story.imageModels())).toEqual([
        { id: 'flux', name: 'FLUX', available: true, noAdult: false },
        { id: 'sdxl', name: 'sdxl', available: false, reason: 'not installed', noAdult: true },
      ]);
      expect(only(calls)).toMatchObject({ method: 'get', path: '/api/generation/options' });
      const { story: down } = stub({ 'get /api/generation/options': new ApiError(500, 'unknown', 'boom') });
      expect(await firstValueFrom(down.imageModels())).toEqual([]);
    });
  });

  it('gives the address of a reference and of a costume without reading anything, with the names encoded', () => {
    const { story, calls } = stub();
    expect(story.referenceUrl('mar azul', 'Zoé Luna')).toBe('http://veritmo.test/api/projects/mar%20azul/story/cast/Zo%C3%A9%20Luna/reference');
    expect(story.referenceUrl('mar', 'Luna', 3)).toBe('http://veritmo.test/api/projects/mar/story/cast/Luna/reference?v=3');
    expect(story.costumeUrl('mar', 'luna-the-pier-c41886fb22.png')).toBe('http://veritmo.test/api/projects/mar/story/costumes/luna-the-pier-c41886fb22.png');
    expect(calls).toEqual([]);
  });
});

describe('ServerStory: a refusal keeps the words of the server', () => {
  const refuse = (status: number, message: string) => new ApiError(status, 'unknown', message);

  it.each([
    [409, 'busy', 'a model is writing in this project'],
    [400, 'refused', 'the cast has no member named Zoé'],
    [422, 'refused', 'the project is not a video project'],
    [404, 'missing', 'no such project'],
    [413, 'tooBig', 'the picture is bigger than 10 MB'],
    [503, 'unavailable', 'no model can write it now'],
    [500, 'failed', 'internal error'],
    [0, 'failed', 'could not reach the server'],
  ])('a %i is %s and says what the server said', async (status, kind, message) => {
    const { story } = stub({ [`post ${BASE}`]: refuse(status, message) });
    const e = await firstValueFrom(story.give('mar', { text: 'x', mode: 'narrative', language: 'es' })).catch((x) => x);
    expect(e).toBeInstanceOf(StoryFailed);
    expect(e).toMatchObject({ kind, status, message });
  });

  it.each([
    [409, 'busy', 'this story is being written'],
    [404, 'missing', 'project "mar" not found'],
    [422, 'refused', 'the project is not a video project'],
  ])('a %i when throwing the story away is %s and says what the server said', async (status, kind, message) => {
    const { story } = stub({ [`delete ${BASE}`]: refuse(status, message) });
    const e = await firstValueFrom(story.deleteStory('mar')).catch((x) => x);
    expect(e).toBeInstanceOf(StoryFailed);
    expect(e).toMatchObject({ kind, status, message });
  });

  it('keeps the name of the video model in the sentence when it is not installed', async () => {
    const sentence = 'speech "model" needs ltx-2.3 installed';
    const { story } = stub({ [`post ${BASE}/project`]: refuse(422, sentence) });
    const e = await firstValueFrom(story.makeFilm('mar', { speech: 'model' })).catch((x) => x);
    expect(e).toMatchObject({ kind: 'refused', status: 422, message: sentence });
  });

  it('is the same on every route and for the voices and the film, which answer another object', async () => {
    const down = refuse(503, 'no image model can draw it now');
    const { story } = stub({ [`post ${BASE}/cast/{name}/reference`]: down, [`get ${BASE}/voices`]: down, [`post ${BASE}/project`]: down });
    const runs: Observable<unknown>[] = [story.drawReference('mar', 'Luna'), story.loadVoices('mar'), story.makeFilm('mar')];
    for (const run of runs) {
      await expect(firstValueFrom(run)).rejects.toMatchObject({ kind: 'unavailable', message: 'no image model can draw it now' });
    }
  });

  it('turns anything that is not an API error into a failure with its message, and keeps a failure it already made', () => {
    expect(failure(new Error('boom'))).toMatchObject({ kind: 'failed', status: 0, message: 'boom' });
    expect(failure('text')).toMatchObject({ kind: 'failed', message: 'text' });
    const own = new StoryFailed('busy', 409, 'x');
    expect(failure(own)).toBe(own);
  });
});

describe('ServerStory: listening to a voice and installing one', () => {
  const create = vi.fn(() => 'blob:wav');
  beforeEach(() => {
    create.mockClear();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('reads the audio with the token and answers an address to play it, sending the speaker only when there is one', async () => {
    const { story, calls } = stub();
    expect(await firstValueFrom(story.previewVoice('Mira esto.', 'voices/a.onnx'))).toBe('blob:wav');
    await firstValueFrom(story.previewVoice('Mira esto.', 'voices/a.onnx', 1));
    expect(calls.map((c) => [c.method, c.path])).toEqual([['postBlob', '/api/tts/preview'], ['postBlob', '/api/tts/preview']]);
    expect(calls[0].options?.body).toEqual({ text: 'Mira esto.', voice: 'voices/a.onnx' });
    expect(calls[1].options?.body).toEqual({ text: 'Mira esto.', voice: 'voices/a.onnx', speaker: 1 });
    expect(create).toHaveBeenCalledTimes(2);
  });

  it('cuts a text over 600 characters at the last word before them, so the server does not refuse it', async () => {
    const { story, calls } = stub();
    await firstValueFrom(story.previewVoice(`${'palabra '.repeat(100)}final`, 'voices/a.onnx'));
    const sent = (calls[0].options?.body as { text: string }).text;
    expect(sent.length).toBeLessThanOrEqual(600);
    expect(sent.endsWith('palabra')).toBe(true);
  });

  it('says missing when the voice is not installed, and makes no address', async () => {
    const { story } = stub({ 'postBlob /api/tts/preview': new ApiError(404, 'not_found', 'the voice is not installed') });
    await expect(firstValueFrom(story.previewVoice('x', 'voices/none.onnx'))).rejects.toMatchObject({ kind: 'missing' });
    expect(create).not.toHaveBeenCalled();
  });

  it('starts the install of a catalog voice by its id and follows its download', async () => {
    const { story, calls } = stub({
      'post /api/downloads': { download: { id: 'dl-1', state: 'queued', name: 'piper-es', bytes: 0, total: 0 } },
      'get /api/downloads/{id}': { download: { id: 'dl-1', state: 'failed', name: 'piper-es', bytes: 10, total: 100, error: 'disk full' } },
    });
    expect(await firstValueFrom(story.installVoice('piper-es'))).toMatchObject({ id: 'dl-1', state: 'queued' });
    expect(await firstValueFrom(story.voiceDownload('dl-1'))).toMatchObject({ state: 'failed', error: 'disk full', bytes: 10, total: 100 });
    expect(calls[0]).toMatchObject({ method: 'post', path: '/api/downloads', options: { body: { id: 'piper-es' } } });
    expect(calls[1]).toMatchObject({ method: 'get', path: '/api/downloads/{id}', options: { path: { id: 'dl-1' } } });
  });
});

describe('ServerStory: the voice service', () => {
  const library = { service: { available: false, reason: 'not_running', detail: 'start it', container: { state: 'stopped' } }, engines: [{ name: 'qwen3', installed: true }], voices: [] };

  it('reads the state of the service from the library, which starts nothing', async () => {
    const { story, calls } = stub({ 'get /api/voices/chatbox': library });
    expect(await firstValueFrom(story.loadVoiceService())).toMatchObject({ available: false, reason: 'not_running', running: false });
    expect(only(calls)).toMatchObject({ method: 'get', path: '/api/voices/chatbox' });
  });

  it('starts the service by its engine and answers its state read again', async () => {
    const running = { ...library, service: { available: true, container: { state: 'running', gpu: 0 } } };
    const { story, calls } = stub({ 'post /api/music/engines/{engine}/start': { container: { state: 'starting' } }, 'get /api/voices/chatbox': running });
    expect(await firstValueFrom(story.startVoiceService())).toMatchObject({ available: true, running: true });
    expect(calls[0]).toMatchObject({ method: 'post', path: '/api/music/engines/{engine}/start', options: { path: { engine: 'chatbox' } } });
    expect(calls[1]).toMatchObject({ method: 'get', path: '/api/voices/chatbox' });
  });

  it('stops the service by its engine and answers its state read again', async () => {
    const { story, calls } = stub({ 'post /api/music/engines/{engine}/stop': { container: { state: 'stopped' } }, 'get /api/voices/chatbox': library });
    expect(await firstValueFrom(story.stopVoiceService())).toMatchObject({ running: false });
    expect(calls[0]).toMatchObject({ method: 'post', path: '/api/music/engines/{engine}/stop', options: { path: { engine: 'chatbox' } } });
  });

  it('says the server\'s words when the service cannot be started', async () => {
    const { story } = stub({ 'post /api/music/engines/{engine}/start': new ApiError(422, 'validation_failed', 'chatbox cannot be started: no models') });
    await expect(firstValueFrom(story.startVoiceService())).rejects.toMatchObject({ kind: 'refused', message: 'chatbox cannot be started: no models' });
  });
});

describe('ServerStory: who can write', () => {
  it('reads the providers and the installed models and gives the options', async () => {
    const { story, calls } = stub({
      'get /api/providers': { providers: [{ id: 'ollama', name: 'Ollama', builtin: true }, { id: 'openai', name: 'OpenAI', text_model: 'gpt-x', remote: true }] },
      'get /api/assist/models': { default: 'a', models: [{ name: 'a' }] },
    });
    const w = await firstValueFrom(story.writers());
    expect(w.map((o) => `${o.provider}/${o.model}`)).toEqual(['ollama/a', 'openai/gpt-x']);
    expect(calls.map((c) => c.path).sort()).toEqual(['/api/assist/models', '/api/providers']);
  });

  it('gives an empty list, not an error, when a read fails', async () => {
    const { story } = stub({ 'get /api/providers': new ApiError(500, 'unknown', 'x'), 'get /api/assist/models': new ApiError(500, 'unknown', 'x') });
    expect(await firstValueFrom(story.writers())).toEqual([]);
  });
});

describe('ServerStory: the songs and the run', () => {
  it('reads the songs of the library', async () => {
    const { story, calls } = stub({ 'get /api/library/songs': [{ project: 'mar', track_id: 't1', variant: 0, title: 'Sea' }] });
    expect(await firstValueFrom(story.songs())).toEqual([{ project: 'mar', track: 't1', variant: 0, title: 'Sea' }]);
    expect(calls[0].path).toBe('/api/library/songs');
  });

  it('gives no songs, not an error, when the read fails', async () => {
    const { story } = stub({ 'get /api/library/songs': new ApiError(500, 'unknown', 'x') });
    expect(await firstValueFrom(story.songs())).toEqual([]);
  });

  it('starts the run of the project and answers its id', async () => {
    const { story, calls } = stub({ 'post /api/projects/{id}/runs': { run: { id: 'r-9' } } });
    expect(await firstValueFrom(story.startRun('mar'))).toBe('r-9');
    expect(calls[0]).toMatchObject({ path: '/api/projects/{id}/runs' });
  });
});

describe('ServerStory: the animation engine', () => {
  it('joins the tiers of each engine, leaves Blender out and says which write their own sound', async () => {
    const { story } = stub({
      'get /api/generation/options': { video: [{ engine: 'ltx-2.3', audio: true, clip_seconds: 2 }, { engine: 'minimax-h3', available: false }, { engine: 'minimax-h3', available: false, clip_seconds: 4.7 }, { engine: 'blender' }, { engine: 'wan', available: true }] },
    });
    const engines = await firstValueFrom(story.animationEngines());
    expect(engines.map((e) => e.id)).toEqual(['ltx-2.3', 'minimax-h3', 'wan']);
    expect(engines[0]).toMatchObject({ name: 'LTX 2.3', available: true, audio: true, completed: true, clipSeconds: 2 });
    expect(engines[1]).toMatchObject({ name: 'MiniMax H3', available: false, audio: false, completed: true, clipSeconds: 4.7 });
    expect(engines[2]).toMatchObject({ completed: false });
  });

  it('gives no engines, not an error, when the read fails', async () => {
    const { story } = stub({ 'get /api/generation/options': new ApiError(500, 'unknown', 'x') });
    expect(await firstValueFrom(story.animationEngines())).toEqual([]);
  });

  it('writes the engine in the configuration of the project and keeps the rest', async () => {
    const { story, calls } = stub({ 'get /api/projects/{id}/config': { yaml: 'project: mar\nscenes: []\n' }, 'put /api/projects/{id}/config': {} });
    await firstValueFrom(story.setAnimationEngine('mar', 'minimax-h3'));
    const put = calls.find((c) => c.method === 'put')!;
    expect(String((put.options as { body: { yaml: string } }).body.yaml)).toContain('engine: minimax-h3');
    expect(String((put.options as { body: { yaml: string } }).body.yaml)).toContain('project: mar');
  });
});
