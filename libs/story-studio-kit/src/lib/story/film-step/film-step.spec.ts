import '@lab/confirm-ui/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideLabForms } from '@lab/forms-kit';
import { STORY, StoryFailed, type Film, type FilmRequest, type ScoreChoice, type Story, type StoryPort, type StoryVoices, type VoiceService, type Writer } from '@lab/story-kit';
import { of, throwError } from 'rxjs';

import { STORY_STUDIO_OPTIONS, type StoryStudioOptions } from '../../core/options';
import { StoryStore } from '../story.store';
import { FilmStep, engineOf, requestOf, scoreChoiceOf, songKey } from './film-step';

const film = (over: Partial<Film> = {}): Film => ({ id: 'mar', scenes: 3, seconds: 12.5, warnings: [], scoreLeftOut: '', score: 'sources/score.wav', subtitles: false, dryRun: false, shots: [], ...over });
const story = (over: Partial<Story> = {}): Story =>
  ({ input: null, treatment: null, plan: null, voices: {}, prompts: {}, missingVoices: [], score: null, shots: [], seconds: 0, faults: [], warnings: [], next: 'project', working: null, ...over }) as unknown as Story;
const score = (over: Record<string, unknown> = {}) => ({ generate: false, project: '', track: '', variant: null, file: '', prompt: '', runId: '', left: '', ...over }) as unknown as NonNullable<Story['score']>;
const service = (over: Partial<VoiceService> = {}): VoiceService => ({ available: true, reason: '', detail: '', running: true, onProcessor: false, engines: [], ...over }) as unknown as VoiceService;
const voices = (cloned: boolean): StoryVoices =>
  ({ language: 'es', members: [{ name: 'Luna', speaks: true, voice: { voice: cloned ? 'chatbox:marta' : 'voices/a.onnx' }, label: 'x', sample: '' }], offered: { female: [], male: [], unspecified: [], chatbox: [] }, missing: [], install: [], notes: [], faults: [] }) as unknown as StoryVoices;

interface Calls {
  score: { choice: ScoreChoice; writer?: Writer }[];
  film: FilmRequest[];
  runs: string[];
  engine: string[];
  order: string[];
}

async function settle(f: ComponentFixture<unknown>): Promise<void> {
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
}

async function open(initial: Story, opts: { lang?: 'en' | 'es'; cloned?: boolean; service?: VoiceService; options?: Partial<StoryStudioOptions>; filmAnswer?: () => unknown; runAnswer?: () => unknown } = {}) {
  const calls: Calls = { score: [], film: [], runs: [], engine: [], order: [] };
  let current = initial;
  const port = {
    load: () => of(current),
    imageModels: () => of([{ id: 'flux', name: 'Flux', available: true, noAdult: false }]),
    writers: () => of([{ provider: 'ollama', name: 'Ollama', model: 'qwen', remote: false, isDefault: true }]),
    songs: () => of([{ project: 'mar', track: 't1', variant: 1, title: 'Sea' }]),
    referencePicture: (_p: string, member: string) => of(`blob:${member}`),
    costumePicture: (_p: string, file: string) => of(`blob:${file}`),
    loadVoices: () => of(voices(opts.cloned === true)),
    loadVoiceService: () => of(opts.service ?? service()),
    chooseScore: (_p: string, choice: ScoreChoice, writer?: Writer) => (calls.score.push({ choice, writer }), of((current = { ...current, score: score('generate' in choice ? { generate: true, project: 'mar-score', prompt: 'slow', runId: 'sc1' } : 'none' in choice ? {} : 'file' in choice ? { file: choice.file } : { project: choice.project, track: choice.track, variant: choice.variant ?? 0 }) } as Story))),
    animationEngines: () =>
      of([
        { id: 'ltx-2.3', name: 'LTX 2.3', available: true, audio: true, completed: true, clipSeconds: 2 },
        { id: 'minimax-h3', name: 'MiniMax H3', available: true, audio: true, completed: true, clipSeconds: 4.7 },
        { id: 'wan', name: 'Wan', available: true, audio: false, completed: false, clipSeconds: 5 },
      ]),
    setAnimationEngine: (_p: string, engine: string) => (calls.engine.push(engine), calls.order.push('engine'), of(undefined)),
    makeFilm: (_p: string, r: FilmRequest) => (calls.film.push(r), calls.order.push(r.dryRun ? 'check' : 'film'), opts.filmAnswer ? opts.filmAnswer() : of(film({ dryRun: r.dryRun === true }))),
    startRun: (p: string) => (calls.runs.push(p), calls.order.push('run'), opts.runAnswer ? opts.runAnswer() : of('run-7')),
  } as unknown as StoryPort;
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideLabForms(), StoryStore, { provide: STORY, useValue: port }, { provide: STORY_STUDIO_OPTIONS, useValue: { lang: opts.lang ?? 'en', ...opts.options } }],
  });
  const store = TestBed.inject(StoryStore);
  store.open('mar');
  const fixture = TestBed.createComponent(FilmStep);
  await settle(fixture);
  return { fixture, el: fixture.nativeElement as HTMLElement, calls, store, cmp: fixture.componentInstance as unknown as Record<string, any> };
}

const q = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const text = (el: HTMLElement, id: string) => (q(el, id)?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('what the forms of the step Film say', () => {
  it('turns the music form into a choice, or none while it is not complete', () => {
    expect(scoreChoiceOf({ kind: 'generate' })).toEqual({ generate: true });
    expect(scoreChoiceOf({ kind: 'none' })).toEqual({ none: true });
    expect(scoreChoiceOf({ kind: 'file', file: '  sources/a.wav ' })).toEqual({ file: 'sources/a.wav' });
    expect(scoreChoiceOf({ kind: 'file', file: ' ' })).toBeNull();
    expect(scoreChoiceOf({ kind: 'song', song: songKey('mar', 't1', 2) })).toEqual({ project: 'mar', track: 't1', variant: 2 });
    expect(scoreChoiceOf({ kind: 'song', song: '' })).toBeNull();
  });

  it('writes an animation engine only when one was chosen and the video model is not the one that speaks', () => {
    expect(engineOf({ speech: 'voices', animation_engine: 'minimax-h3' })).toBe('minimax-h3');
    expect(engineOf({ speech: 'voices', animation_engine: 'auto' })).toBeUndefined();
    expect(engineOf({ speech: 'model', animation_engine: 'minimax-h3' })).toBeUndefined();
    expect(engineOf({})).toBeUndefined();
  });

  it('sends only what is not the server\'s own choice, and no lip sync when the video model speaks', () => {
    expect(requestOf({ subtitles: false, speech: 'voices', lipsync: false, image_model: 'auto', retouch_engine: 'auto' })).toEqual({});
    expect(requestOf({ subtitles: true, speech: 'voices', lipsync: true, image_model: 'flux', retouch_engine: 'qwen' })).toEqual({ subtitles: true, lipsync: true, imageModel: 'flux', retouchEngine: 'qwen' });
    expect(requestOf({ subtitles: true, speech: 'model', lipsync: true })).toEqual({ subtitles: true, speech: 'model' });
  });
});

describe('the step Film', () => {
  it('says there is no music yet, offers the four choices and the way to make the film', async () => {
    const { el } = await open(story());
    expect(text(el, 'film-music-now')).toBe('No music chosen yet: the film is made without it.');
    expect(q(el, 'film-how')).not.toBeNull();
    expect(q(el, 'film-writer')).not.toBeNull();
    expect(q(el, 'film-check')).not.toBeNull();
    expect(q(el, 'film-made')).toBeNull();
  });

  it('chooses the music, with the writer only for a generated one', async () => {
    const { fixture, el, calls, cmp } = await open(story());
    cmp['writer'].set({ provider: 'ollama', model: 'qwen' });
    (q(el, 'film-score-apply') as HTMLButtonElement).click();
    await settle(fixture);
    expect(calls.score).toEqual([{ choice: { generate: true }, writer: { provider: 'ollama', model: 'qwen' } }]);
    expect(text(el, 'film-music-now')).toContain('A new song, made in the project mar-score');
    expect(text(el, 'film-music-run')).toContain('sc1');
    cmp['scoreModel'].set({ kind: 'none' });
    await settle(fixture);
    expect(q(el, 'film-writer')).toBeNull();
    (q(el, 'film-score-apply') as HTMLButtonElement).click();
    await settle(fixture);
    expect(calls.score[1]).toEqual({ choice: { none: true }, writer: undefined });
    expect(text(el, 'film-music-now')).toBe('No music.');
  });

  it('takes a song of the library and a file, and cannot apply a choice that is not complete', async () => {
    const { fixture, el, calls, cmp } = await open(story());
    cmp['scoreModel'].set({ kind: 'song', song: '' });
    await settle(fixture);
    expect((q(el, 'film-score-apply') as HTMLButtonElement).disabled).toBe(true);
    cmp['scoreModel'].set({ kind: 'song', song: songKey('mar', 't1', 1) });
    await settle(fixture);
    (q(el, 'film-score-apply') as HTMLButtonElement).click();
    await settle(fixture);
    expect(calls.score[0].choice).toEqual({ project: 'mar', track: 't1', variant: 1 });
    expect(text(el, 'film-music-now')).toBe('The song t1 (variant 2) of the project mar.');
    cmp['scoreModel'].set({ kind: 'file', file: '' });
    await settle(fixture);
    expect((q(el, 'film-score-apply') as HTMLButtonElement).disabled).toBe(true);
  });

  it('starts with the music the server holds, and says why when it left it out', async () => {
    const held = await open(story({ score: score({ project: 'mar', track: 't1', variant: 1 }) }));
    expect(held.cmp['scoreModel']()).toMatchObject({ kind: 'song', song: songKey('mar', 't1', 1) });
    TestBed.resetTestingModule();
    const left = await open(story({ score: score({ generate: true, left: 'no music engine is installed here' }) }));
    expect(text(left.el, 'film-music-left')).toBe('The server left the music out: no music engine is installed here. The film goes on without it.');
  });

  it('checks the film with a dry run, shows its summary, and only when the person accepts makes it and sends it to the Run', async () => {
    const { fixture, el, calls, store, cmp } = await open(story({ score: score({ none: true }) }), { options: { runLink: (id) => `/runs/${id}` } });
    cmp['optionsModel'].set({ subtitles: true, speech: 'voices', lipsync: false, image_model: 'auto', retouch_engine: 'auto', animation_engine: 'auto' });
    await settle(fixture);
    (q(el, 'film-check') as HTMLButtonElement).click();
    await settle(fixture);
    expect(calls.film).toEqual([{ subtitles: true, dryRun: true }]);
    expect(q(el, 'film-summary')).not.toBeNull();
    expect(text(el, 'film-summary-made')).toBe('3 scenes, 12.5 seconds.');
    expect(text(el, 'film-summary-nothing')).toBe('The server has nothing to warn about.');
    (q(el, 'film-summary-cancel') as HTMLButtonElement).click();
    await settle(fixture);
    expect(q(el, 'film-summary')).toBeNull();
    expect(calls.film).toHaveLength(1);
    expect(calls.runs).toEqual([]);
    expect(store.film()).toBeNull();
    (q(el, 'film-check') as HTMLButtonElement).click();
    await settle(fixture);
    (q(el, 'film-summary-make') as HTMLButtonElement).click();
    await settle(fixture);
    expect(calls.film.at(-1)).toEqual({ subtitles: true, dryRun: false });
    expect(calls.order).toEqual(['check', 'check', 'film', 'run']);
    expect(q(el, 'film-summary')).toBeNull();
    expect(text(el, 'film-made')).toContain('3 scenes, 12.5 seconds.');
    expect(text(el, 'film-sent')).toContain('Sent to the Run: run-7.');
    expect(q(el, 'film-run-link')?.getAttribute('href')).toBe('/runs/run-7');
    expect(q(el, 'film-send')).toBeNull();
  });

  it('says in the summary everything the film uses: the pictures, the retouch, the animation, the voices and the music', async () => {
    const cast = [{ name: 'Luna', reference: 'luna.png', referenceModel: 'flux' }, { name: 'Teo', reference: 'teo.png', referenceModel: 'flux' }];
    const treatment = { cast, costumes: [{ member: 'Luna', reference: 'c1.png' }] };
    const { fixture, el, cmp } = await open(story({ treatment: treatment as unknown as Story['treatment'], score: score({ generate: true, project: 'mar-score', track: 'score' }) }), { cloned: false });
    cmp['optionsModel'].set({ subtitles: true, speech: 'voices', lipsync: true, image_model: 'flux', retouch_engine: 'qwen', animation_engine: 'minimax-h3' });
    await settle(fixture);
    (q(el, 'film-check') as HTMLButtonElement).click();
    await settle(fixture);
    expect(text(el, 'film-summary-cast')).toBe('Pictures of the cast2 reference pictures and 1 costume, already drawn with flux');
    expect(text(el, 'film-summary-shots')).toContain('Flux');
    expect(text(el, 'film-summary-retouch')).toContain('Qwen');
    expect(text(el, 'film-summary-animation')).toContain('MiniMax H3 (it writes its own sound)');
    expect(text(el, 'film-summary-voices')).toContain('The voices of the cast: Luna: x');
    expect(text(el, 'film-summary-subtitles')).toContain('Yes');
    expect(text(el, 'film-summary-lipsync')).toContain('Yes');
    expect(text(el, 'film-summary-music')).toContain('sources/score.wav (a new song)');
  });

  it('writes the animation engine in the project before the run, and not when the video model speaks', async () => {
    const chosen = await open(story());
    chosen.cmp['optionsModel'].set({ subtitles: false, speech: 'voices', lipsync: false, image_model: 'auto', retouch_engine: 'auto', animation_engine: 'minimax-h3' });
    await settle(chosen.fixture);
    (q(chosen.el, 'film-check') as HTMLButtonElement).click();
    await settle(chosen.fixture);
    (q(chosen.el, 'film-summary-make') as HTMLButtonElement).click();
    await settle(chosen.fixture);
    expect(chosen.calls.engine).toEqual(['minimax-h3']);
    expect(chosen.calls.order).toEqual(['check', 'film', 'engine', 'run']);
    TestBed.resetTestingModule();
    const speaks = await open(story());
    speaks.cmp['optionsModel'].set({ subtitles: false, speech: 'model', lipsync: false, image_model: 'auto', retouch_engine: 'auto', animation_engine: 'minimax-h3' });
    await settle(speaks.fixture);
    (q(speaks.el, 'film-check') as HTMLButtonElement).click();
    await settle(speaks.fixture);
    expect(text(speaks.el, 'film-summary-animation')).toContain('LTX 2.3: it moves the pictures and says the lines');
    expect(text(speaks.el, 'film-summary-voices')).toContain('the video model says the lines');
    (q(speaks.el, 'film-summary-make') as HTMLButtonElement).click();
    await settle(speaks.fixture);
    expect(speaks.calls.engine).toEqual([]);
    expect(speaks.calls.runs).toEqual(['mar']);
  });

  it('lists only the engines the server completes and that can be used, and says LTX 2.3 is the one that speaks', async () => {
    const { cmp } = await open(story());
    const field = (cmp['optionsSchema']().fields as { key?: string; options?: { value: string; label: string }[] }[]).find((f) => f.key === 'animation_engine')!;
    expect(field.options?.map((o) => o.value)).toEqual(['auto', 'ltx-2.3', 'minimax-h3']);
    expect(field.options?.[2].label).toBe('MiniMax H3 (it writes its own sound)');
  });

  it('shows the warnings of the server in the summary', async () => {
    const { fixture, el } = await open(story(), { filmAnswer: () => of(film({ warnings: ['shot b02: two people', 'the film has no music: none'], score: '' })) });
    (q(el, 'film-check') as HTMLButtonElement).click();
    await settle(fixture);
    expect(Array.from(el.querySelectorAll('[data-testid="film-summary-warning"]')).map((n) => n.textContent)).toEqual(['shot b02: two people', 'the film has no music: none']);
    expect(text(el, 'film-summary-music')).toContain('No music');
  });

  it('keeps the film made and offers sending it again when the run did not start', async () => {
    let fail = true;
    const { fixture, el, calls } = await open(story(), { runAnswer: () => (fail ? throwError(() => new StoryFailed('busy', 409, 'a run is queued or active in this project')) : of('run-9')) });
    (q(el, 'film-check') as HTMLButtonElement).click();
    await settle(fixture);
    (q(el, 'film-summary-make') as HTMLButtonElement).click();
    await settle(fixture);
    expect(q(el, 'film-made')).not.toBeNull();
    expect(q(el, 'film-sent')).toBeNull();
    expect(el.querySelector('lab-failure-card')).not.toBeNull();
    fail = false;
    (q(el, 'film-send') as HTMLButtonElement).click();
    await settle(fixture);
    expect(calls.runs).toEqual(['mar', 'mar']);
    expect(text(el, 'film-sent')).toContain('run-9');
  });

  it('names the run and does not link it when the host gives no address', async () => {
    const { fixture, el } = await open(story());
    (q(el, 'film-check') as HTMLButtonElement).click();
    await settle(fixture);
    (q(el, 'film-summary-make') as HTMLButtonElement).click();
    await settle(fixture);
    expect(text(el, 'film-sent')).toContain('run-7');
    expect(q(el, 'film-run-link')).toBeNull();
  });

  it('says the video model speaks, with its cost, and does not send lip sync', async () => {
    const { fixture, el, calls, cmp } = await open(story());
    cmp['optionsModel'].set({ subtitles: false, speech: 'model', lipsync: true, image_model: 'auto', retouch_engine: 'auto' });
    await settle(fixture);
    expect(text(el, 'film-model-hint')).toContain('LTX 2.3');
    (q(el, 'film-check') as HTMLButtonElement).click();
    await settle(fixture);
    expect(calls.film[0]).toEqual({ speech: 'model', dryRun: true });
    expect(text(el, 'film-model-hint')).toContain('LTX 2.3');
  });

  it('asks to start the voice service before making the film when a cloned voice is used and it is stopped', async () => {
    const stopped = service({ available: false, running: false, reason: 'not_running' });
    const { fixture, el, calls, cmp } = await open(story(), { cloned: true, service: stopped });
    expect(text(el, 'film-needs-service')).toContain('start it before making the film');
    expect(q(el, 'film-service-start')).not.toBeNull();
    expect((q(el, 'film-check') as HTMLButtonElement).disabled).toBe(true);
    cmp['check']();
    expect(calls.film).toEqual([]);
    cmp['optionsModel'].set({ subtitles: false, speech: 'model', lipsync: false, image_model: 'auto', retouch_engine: 'auto' });
    await settle(fixture);
    expect(q(el, 'film-needs-service')).toBeNull();
    expect((q(el, 'film-check') as HTMLButtonElement).disabled).toBe(false);
  });

  it('says nothing of the voice service when no cloned voice is used', async () => {
    const { el } = await open(story(), { cloned: false });
    expect(q(el, 'film-service')).toBeNull();
    expect(q(el, 'film-needs-service')).toBeNull();
    expect((q(el, 'film-check') as HTMLButtonElement).disabled).toBe(false);
  });

  it('shows what the server refused in its words and makes nothing', async () => {
    const { fixture, el, store } = await open(story(), { filmAnswer: () => throwError(() => new StoryFailed('refused', 422, 'speech "model" needs LTX 2.3 and it is not installed')) });
    (q(el, 'film-check') as HTMLButtonElement).click();
    await settle(fixture);
    expect(q(el, 'film-summary')).toBeNull();
    expect(store.failure()?.message).toContain('LTX 2.3');
    expect(q(el, 'story-failed') ?? el.querySelector('lab-failure-card')).not.toBeNull();
  });

  it('is drawn in Spanish when the host says so', async () => {
    const { el } = await open(story(), { lang: 'es' });
    expect(text(el, 'film-music-now')).toBe('Aún no hay música elegida: la película se hace sin ella.');
    expect(text(el, 'film-check')).toContain('Comprobar la película');
  });
});
