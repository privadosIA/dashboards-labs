import { TestBed } from '@angular/core/testing';
import { BusyService } from '@lab/busy-ui';
import { STORY, StoryFailed, type Story, type StoryPort, type StoryVoices, type VoiceDownload } from '@lab/story-kit';
import { Subject, of, throwError, type Observable } from 'rxjs';

import { STORY_STUDIO_OPTIONS } from '../core/options';
import { INSTALL_POLL_MS, StoryStore } from './story.store';

const story = (over: Partial<Story> = {}): Story =>
  ({ input: null, treatment: null, plan: null, voices: {}, prompts: {}, missingVoices: [], score: null, shots: [], seconds: 0, faults: [], warnings: [], next: 'voices', working: null, ...over }) as unknown as Story;
const view = (over: Partial<StoryVoices> = {}): StoryVoices => ({
  language: 'es',
  members: [{ name: 'Luna', gender: 'female', speaks: true, voice: { voice: 'voices/a.onnx', speaker: null }, label: 'A', sample: 'hola' }],
  offered: { female: [], male: [], unspecified: [], chatbox: [] },
  missing: [],
  install: [],
  notes: ['Luna: A, a female voice'],
  faults: [],
  ...over,
});
const download = (over: Partial<VoiceDownload> = {}): VoiceDownload => ({ id: 'dl-1', state: 'running', name: 'piper-es', bytes: 10, total: 100, error: '', ...over });

function fakePort() {
  const calls: string[] = [];
  const answers: Observable<Story>[] = [];
  let loaded = story();
  let voices = view();
  const states: VoiceDownload[] = [];
  const port = {
    calls,
    answers,
    states,
    set loaded(s: Story) {
      loaded = s;
    },
    set voices(v: StoryVoices) {
      voices = v;
    },
    load: () => (calls.push('load'), of(loaded)),
    loadVoices: () => (calls.push('loadVoices'), of(voices)),
    giveVoices: () => (calls.push('giveVoices'), of(voices)),
    saveVoices: (_p: string, map: unknown) => (calls.push(`saveVoices ${JSON.stringify(map)}`), of(voices)),
    previewVoice: (text: string, voice: string, speaker?: number | null) => (calls.push(`preview ${text} ${voice} ${speaker ?? ''}`), of('blob:wav')),
    installVoice: (id: string) => (calls.push(`install ${id}`), of(states.shift() ?? download({ state: 'queued', bytes: 0, total: 0 }))),
    voiceDownload: (id: string) => (calls.push(`download ${id}`), of(states.shift() ?? download({ state: 'succeeded' }))),
    writePrompts: (_p: string, o: unknown) => (calls.push(`writePrompts ${JSON.stringify(o)}`), answers.shift() ?? of(loaded)),
    savePrompt: (_p: string, scene: string, edit: unknown) => (calls.push(`savePrompt ${scene} ${JSON.stringify(edit)}`), answers.shift() ?? of(loaded)),
    rewritePrompt: (_p: string, scene: string, text: string, w: unknown) => (calls.push(`rewrite ${scene} ${text} ${JSON.stringify(w ?? null)}`), answers.shift() ?? of(loaded)),
    imageModels: () => of([]),
  };
  return port;
}

class FakeAudio {
  static made: FakeAudio[] = [];
  listeners: Record<string, () => void> = {};
  paused = false;
  constructor(public src: string) {
    FakeAudio.made.push(this);
  }
  addEventListener(name: string, fn: () => void): void {
    this.listeners[name] = fn;
  }
  play(): Promise<void> {
    return Promise.resolve();
  }
  pause(): void {
    this.paused = true;
  }
}

function setup(port: ReturnType<typeof fakePort>) {
  TestBed.configureTestingModule({ providers: [StoryStore, { provide: STORY, useValue: port as unknown as StoryPort }, { provide: STORY_STUDIO_OPTIONS, useValue: { lang: 'en' } }] });
  const store = TestBed.inject(StoryStore);
  store.open('mar');
  return store;
}

describe('StoryStore: the voices', () => {
  beforeEach(() => {
    FakeAudio.made = [];
    vi.stubGlobal('Audio', FakeAudio);
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('reads the voices of the step and keeps them apart from the story', () => {
    const port = fakePort();
    const store = setup(port);
    expect(store.voices()).toBeNull();
    store.loadVoices();
    expect(store.voices()?.members[0].name).toBe('Luna');
    expect(store.story()?.next).toBe('voices');
  });

  it('gives the voices as a blocking job, keeps the server\'s notes and reads the story again for the shots and the next step', () => {
    const port = fakePort();
    const store = setup(port);
    const run = vi.spyOn(TestBed.inject(BusyService), 'run');
    port.calls.length = 0;
    port.loaded = story({ next: 'prompts' });
    store.giveVoices();
    expect(run).toHaveBeenCalledWith(expect.objectContaining({ label: 'Choosing the voices…' }), expect.anything());
    expect(port.calls).toEqual(['giveVoices', 'load']);
    expect(store.voiceNotes()).toEqual(['Luna: A, a female voice']);
    expect(store.story()?.next).toBe('prompts');
    expect(store.busy()).toBeNull();
  });

  it('saves the person\'s choice as a blocking job and does not keep notes the server did not write', () => {
    const port = fakePort();
    const store = setup(port);
    const run = vi.spyOn(TestBed.inject(BusyService), 'run');
    store.saveVoices({ Luna: { voice: 'voices/b.onnx', speaker: 1 } });
    expect(run).toHaveBeenCalledWith(expect.objectContaining({ label: 'Saving the voices…' }), expect.anything());
    expect(port.calls).toContain('saveVoices {"Luna":{"voice":"voices/b.onnx","speaker":1}}');
    expect(store.voiceNotes()).toEqual([]);
  });

  it('keeps the refusal of a bad choice as the server said it and leaves the voices as they were', () => {
    const port = fakePort();
    const store = setup(port);
    store.loadVoices();
    port.saveVoices = () => throwError(() => new StoryFailed('refused', 422, 'that voice is not installed'));
    store.saveVoices({ Luna: { voice: 'voices/none.onnx' } });
    expect(store.failure()?.message).toBe('that voice is not installed');
    expect(store.voices()?.members[0].voice?.voice).toBe('voices/a.onnx');
    expect(store.busy()).toBeNull();
  });

  it('plays a line with the voice it was given, one at a time, and revokes the address when it ends', async () => {
    const port = fakePort();
    const store = setup(port);
    store.listen('Luna', 'hola', 'voices/a.onnx', null);
    await Promise.resolve();
    expect(port.calls).toContain('preview hola voices/a.onnx ');
    expect(store.listening()).toBe('Luna');
    expect(FakeAudio.made).toHaveLength(1);
    store.listen('Teo', 'adiós', 'voices/b.onnx', 1);
    await Promise.resolve();
    expect(FakeAudio.made[0].paused).toBe(true);
    expect(store.listening()).toBe('Teo');
    FakeAudio.made[1].listeners['ended']();
    expect(store.listening()).toBeNull();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:wav');
  });

  it('says why a voice could not be played, with the server\'s sentence', () => {
    const port = fakePort();
    const store = setup(port);
    port.previewVoice = () => throwError(() => new StoryFailed('missing', 404, 'the voice is not installed'));
    store.listen('Luna', 'hola', 'voices/none.onnx', null);
    expect(store.listenFailure()).toEqual({ member: 'Luna', text: 'the voice is not installed' });
    expect(store.listening()).toBeNull();
  });

  it('stops what is playing and everything when the page closes', async () => {
    const port = fakePort();
    const store = setup(port);
    store.listen('Luna', 'hola', 'voices/a.onnx', null);
    await Promise.resolve();
    store.stopListening();
    expect(FakeAudio.made[0].paused).toBe(true);
    expect(store.listening()).toBeNull();
  });

  it('installs a voice in the background, follows its download every two seconds and reads the voices again when it succeeds', () => {
    vi.useFakeTimers();
    const port = fakePort();
    const store = setup(port);
    const run = vi.spyOn(TestBed.inject(BusyService), 'run');
    port.states.push(download({ state: 'queued', bytes: 0, total: 0 }), download({ state: 'running', bytes: 50, total: 100 }), download({ state: 'succeeded', bytes: 100, total: 100 }));
    store.installVoice('piper-es');
    expect(store.installs()['piper-es']).toMatchObject({ state: 'queued' });
    vi.advanceTimersByTime(INSTALL_POLL_MS);
    expect(store.installs()['piper-es']).toMatchObject({ state: 'running', bytes: 50 });
    port.calls.length = 0;
    vi.advanceTimersByTime(INSTALL_POLL_MS);
    expect(store.installs()['piper-es']).toBeUndefined();
    expect(port.calls).toEqual(['download dl-1', 'loadVoices']);
    expect(run).not.toHaveBeenCalled();
  });

  it('keeps a failed install with the server\'s reason and stops asking', () => {
    vi.useFakeTimers();
    const port = fakePort();
    const store = setup(port);
    port.states.push(download({ state: 'failed', error: 'disk full' }));
    store.installVoice('piper-es');
    expect(store.installs()['piper-es']).toMatchObject({ state: 'failed', error: 'disk full' });
    port.calls.length = 0;
    vi.advanceTimersByTime(INSTALL_POLL_MS * 3);
    expect(port.calls).toEqual([]);
  });

  it('says an install that could not even start', () => {
    vi.useFakeTimers();
    const port = fakePort();
    const store = setup(port);
    port.installVoice = () => throwError(() => new StoryFailed('failed', 502, 'the catalog is not reachable'));
    store.installVoice('piper-es');
    expect(store.installs()['piper-es']).toMatchObject({ state: 'failed', error: 'the catalog is not reachable' });
    TestBed.resetTestingModule();
  });
});

describe('StoryStore: the prompts', () => {
  afterEach(() => vi.restoreAllMocks());

  it('writes the prompts of the film as a blocking job with only what was asked, and takes the story the server answers', () => {
    const port = fakePort();
    const store = setup(port);
    const run = vi.spyOn(TestBed.inject(BusyService), 'run');
    port.answers.push(of(story({ next: 'project' })));
    store.writePrompts({ onlyMissing: true, provider: 'ollama' });
    expect(run).toHaveBeenCalledWith(expect.objectContaining({ label: 'The director is writing the prompts…' }), expect.anything());
    expect(port.calls).toContain('writePrompts {"onlyMissing":true,"provider":"ollama"}');
    expect(store.story()?.next).toBe('project');
  });

  it('says which shot is being saved or rewritten, and clears it when the call ends', () => {
    const port = fakePort();
    const store = setup(port);
    const answer = new Subject<Story>();
    port.answers.push(answer);
    store.savePrompt('b01', { camera: 'pan' });
    expect(store.shotBusy()).toBe('b01');
    expect(port.calls).toContain('savePrompt b01 {"camera":"pan"}');
    answer.next(story());
    answer.complete();
    expect(store.shotBusy()).toBeNull();
    store.rewritePrompt('b02', 'closer', { provider: 'ollama' });
    expect(port.calls).toContain('rewrite b02 closer {"provider":"ollama"}');
  });

  it('keeps the refusal of a shot that cannot be rewritten yet and frees the shot', () => {
    const port = fakePort();
    const store = setup(port);
    port.answers.push(throwError(() => new StoryFailed('busy', 409, 'write the prompts first')));
    store.rewritePrompt('b01', 'closer');
    expect(store.failure()).toMatchObject({ kind: 'busy', message: 'write the prompts first' });
    expect(store.shotBusy()).toBeNull();
    expect(store.busy()).toBeNull();
  });
});
