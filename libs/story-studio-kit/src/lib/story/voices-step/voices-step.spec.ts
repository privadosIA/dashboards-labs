import { ComponentFixture, TestBed } from '@angular/core/testing';
import { answerConfirm } from '@lab/confirm-ui/testing';
import { provideLabForms } from '@lab/forms-kit';
import { STORY, StoryFailed, type Story, type StoryPort, type StoryVoices, type VoiceDownload, type VoiceMember, type VoiceOption, type VoiceService } from '@lab/story-kit';
import { of, throwError } from 'rxjs';

import { STORY_STUDIO_OPTIONS } from '../../core/options';
import { INSTALL_POLL_MS, StoryStore } from '../story.store';
import { VoicesStep } from './voices-step';

const option = (voice: string, label: string, gender: VoiceOption['gender'], speaker: number | null = null): VoiceOption => ({ voice, speaker, label, language: 'es', gender, engine: '' });
const member = (name: string, over: Partial<VoiceMember> = {}): VoiceMember => ({ name, gender: '', speaks: true, voice: null, label: '', sample: `Soy ${name}.`, ...over });
const voices = (over: Partial<StoryVoices> = {}): StoryVoices => ({
  language: 'es',
  members: [member('Luna', { gender: 'female' }), member('Teo', { gender: 'male' }), member('Mute', { speaks: false, sample: '' })],
  offered: { female: [option('voices/a.onnx', 'Ana', 'female')], male: [option('voices/m.onnx', 'Mario', 'male')], unspecified: [], chatbox: [] },
  missing: [],
  install: [],
  notes: [],
  faults: [],
  ...over,
});
const story = (over: Partial<Story> = {}): Story =>
  ({ input: null, treatment: null, plan: { beats: [], approved: true, by: 'user', note: '' }, voices: {}, prompts: {}, missingVoices: [], score: null, shots: [], seconds: 0, faults: [], warnings: [], next: 'voices', working: null, ...over }) as unknown as Story;

async function settle(f: ComponentFixture<unknown>): Promise<void> {
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
}

async function open(initial: StoryVoices, { lang = 'en', current = story(), port: extra = {} }: { lang?: 'en' | 'es'; current?: Story; port?: Partial<Record<keyof StoryPort, unknown>> } = {}) {
  const calls: string[] = [];
  let held = initial;
  let service: VoiceService = { available: false, reason: 'not_running', detail: 'start it', running: false, onProcessor: false, engines: [{ name: 'qwen3', installed: true }] };
  const port = {
    load: () => of(current),
    loadVoices: () => (calls.push('loadVoices'), of(held)),
    giveVoices: () => (calls.push('giveVoices'), of((held = voices({ members: held.members.map((m) => (m.speaks ? { ...m, voice: { voice: 'voices/a.onnx', speaker: null }, label: 'Ana' } : m)), notes: ['Luna: Ana, a female voice'] })))),
    saveVoices: (_p: string, map: unknown) => (calls.push(`saveVoices ${JSON.stringify(map)}`), of(held)),
    previewVoice: (text: string, voice: string) => (calls.push(`preview ${text} ${voice}`), of('blob:wav')),
    installVoice: (id: string) => (calls.push(`install ${id}`), of<VoiceDownload>({ id: 'dl-1', state: 'running', name: id, bytes: 1024 * 1024, total: 4 * 1024 * 1024, error: '' })),
    loadVoiceService: () => (calls.push('loadVoiceService'), of(service)),
    startVoiceService: () => (calls.push('startVoiceService'), of((service = { ...service, available: true, running: true }))),
    stopVoiceService: () => (calls.push('stopVoiceService'), of((service = { ...service, available: false, running: false, reason: 'not_running' }))),
    voiceDownload: () => of<VoiceDownload>({ id: 'dl-1', state: 'succeeded', name: 'x', bytes: 1, total: 1, error: '' }),
    imageModels: () => of([]),
    ...extra,
  } as unknown as StoryPort;
  TestBed.configureTestingModule({ providers: [provideLabForms(), StoryStore, { provide: STORY, useValue: port }, { provide: STORY_STUDIO_OPTIONS, useValue: { lang } }] });
  const store = TestBed.inject(StoryStore);
  store.open('mar');
  const fixture = TestBed.createComponent(VoicesStep);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  const cmp = fixture.componentInstance as unknown as Record<string, any>;
  return { fixture, el, calls, store, cmp };
}

const q = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const all = (el: HTMLElement, id: string) => Array.from(el.querySelectorAll(`[data-testid="${id}"]`)) as HTMLElement[];
const text = (el: HTMLElement, id: string) => (q(el, id)?.textContent ?? '').replace(/\s+/g, ' ').trim();
const card = (el: HTMLElement, name: string) => all(el, 'voices-card').find((c) => c.dataset['member'] === name)!;
const within = (c: HTMLElement, id: string) => c.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;

describe('the step Voices', () => {
  beforeEach(() => vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('reads the voices when it opens and draws a card for each member with their gender, their first line and Listen', async () => {
    const { el, calls } = await open(voices());
    expect(calls).toContain('loadVoices');
    expect(all(el, 'voices-card').map((c) => c.dataset['member'])).toEqual(['Luna', 'Teo', 'Mute']);
    const luna = card(el, 'Luna');
    expect(within(luna, 'voices-gender')?.textContent).toBe('Female');
    expect(within(luna, 'voices-sample')?.textContent).toContain('Soy Luna.');
    expect(within(luna, 'voices-listen')?.hasAttribute('disabled')).toBe(true);
  });

  it('says that someone who does not speak needs no voice and offers none', async () => {
    const { el } = await open(voices());
    const mute = card(el, 'Mute');
    expect(within(mute, 'voices-silent')?.textContent).toContain('Does not speak in any scene');
    expect(within(mute, 'voices-listen')).toBeNull();
    expect(mute.querySelector('dynamic-form')).toBeNull();
  });

  it('gives each one a voice, shows why and offers listening to the line with that voice', async () => {
    const { el, fixture, calls } = await open(voices());
    expect(text(el, 'voices-give')).toBe('Give each one a voice');
    q(el, 'voices-give')!.click();
    await settle(fixture);
    expect(calls).toContain('giveVoices');
    expect(text(el, 'voices-notes')).toContain('Luna: Ana, a female voice');
    expect(text(el, 'voices-ready')).toContain('the next step is the prompts');
    expect(text(el, 'voices-give')).toBe('Choose the voices again');
    const play = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('Audio', class { constructor(public src: string) {} addEventListener() {} play = play; pause() {} });
    within(card(el, 'Luna'), 'voices-listen')!.click();
    await settle(fixture);
    expect(calls).toContain('preview Soy Luna. voices/a.onnx');
    expect(play).toHaveBeenCalled();
    expect(within(card(el, 'Luna'), 'voices-listen')?.textContent).toContain('Stop');
  });

  it('saves a pick with every voice as it is held and the change, and does nothing when the pick is the voice they have', async () => {
    const v = voices({ members: [member('Luna', { gender: 'female', voice: { voice: 'voices/a.onnx', speaker: null } }), member('Teo', { gender: 'male' })] });
    const { cmp, calls, fixture } = await open(v);
    await cmp['pick'](v.members[0], { voice: 'voices/a.onnx' });
    expect(calls.filter((c) => c.startsWith('saveVoices'))).toEqual([]);
    await cmp['pick'](v.members[1], { voice: 'voices/m.onnx' });
    await settle(fixture);
    expect(calls).toContain('saveVoices {"Luna":{"voice":"voices/a.onnx"},"Teo":{"voice":"voices/m.onnx"}}');
  });

  it('asks before changing the voices when the story already has prompts, and changes nothing if the person says no', async () => {
    const prompt = { scene: 'b01', imagePrompt: 'x', videoPrompt: '', camera: '', shotSize: '', cast: [], by: 'director', review: [], continuityNote: '', note: '', extra: {} };
    const v = voices({ members: [member('Teo', { gender: 'male' })] });
    const { cmp, calls, fixture } = await open(v, { current: story({ prompts: { b01: prompt } }) });
    const picking = cmp['pick'](v.members[0], { voice: 'voices/m.onnx' });
    await settle(fixture);
    await new Promise((r) => setTimeout(r, 20));
    expect(document.body.textContent).toContain('Change the voices?');
    await answerConfirm('no');
    await picking;
    expect(calls.filter((c) => c.startsWith('saveVoices'))).toEqual([]);
    const again = cmp['pick'](v.members[0], { voice: 'voices/m.onnx' });
    await answerConfirm('yes');
    await again;
    expect(calls.filter((c) => c.startsWith('saveVoices'))).toHaveLength(1);
  });

  it('lists the voices to install while a member has none, installs one and follows it, then reads the cards again', async () => {
    const install = [{ id: 'piper-es_ES-davefx-medium', label: 'es_ES-davefx-medium', language: 'es_ES', gender: '' as const, install: 'POST /api/downloads {"id": "piper-es_ES-davefx-medium"}' }];
    const v = voices({ offered: { female: [], male: [], unspecified: [], chatbox: [] }, missing: ['Luna', 'Teo'], install });
    const { el, fixture, calls } = await open(v);
    expect(text(el, 'voices-missing')).toContain('Luna, Teo have no installed voice in es');
    expect(all(el, 'voices-no-voice')).toHaveLength(2);
    vi.useFakeTimers();
    q(el, 'voices-install-button')!.click();
    await settle(fixture);
    expect(calls).toContain('install piper-es_ES-davefx-medium');
    expect(text(el, 'voices-install-state')).toBe('Downloading: 1.0 MB of 4.0 MB');
    expect(q(el, 'voices-install-button')?.hasAttribute('disabled')).toBe(true);
    calls.length = 0;
    vi.advanceTimersByTime(INSTALL_POLL_MS);
    await settle(fixture);
    expect(calls).toContain('loadVoices');
  });

  it('does not offer installing while a voice is installed, even when the server names who still waits for one', async () => {
    const install = [{ id: 'p', label: 'P', language: 'es', gender: '' as const, install: '' }];
    const { el } = await open(voices({ missing: ['Luna', 'Teo'], install }));
    expect(q(el, 'voices-missing')).toBeNull();
    expect(all(el, 'voices-no-voice')).toHaveLength(0);
  });

  it('shows the faults of the server as written and a failed install with its reason', async () => {
    const install = [{ id: 'p', label: 'P', language: 'es', gender: '' as const, install: '' }];
    const v = voices({ faults: ['Luna and Teo have the same voice'], offered: { female: [], male: [], unspecified: [], chatbox: [] }, missing: ['Luna'], install });
    const { el, fixture } = await open(v, { port: { installVoice: () => of<VoiceDownload>({ id: 'd', state: 'failed', name: 'p', bytes: 0, total: 0, error: 'disk full' }) } });
    expect(text(el, 'voices-faults')).toContain('Luna and Teo have the same voice');
    q(el, 'voices-install-button')!.click();
    await settle(fixture);
    expect(text(el, 'voices-install-state')).toBe('The download failed: disk full');
    expect(q(el, 'voices-install-button')?.hasAttribute('disabled')).toBe(false);
  });

  it('is all in Spanish when the page is', async () => {
    const { el } = await open(voices(), { lang: 'es' });
    expect(text(el, 'voices-give')).toBe('Dar una voz a cada uno');
    expect(within(card(el, 'Luna'), 'voices-gender')?.textContent).toBe('Mujer');
    expect(within(card(el, 'Mute'), 'voices-silent')?.textContent).toContain('No habla en ninguna escena');
  });

  describe('cloned voices', () => {
    const cloned = (voice: string, label: string): VoiceOption => ({ voice, speaker: null, label, language: 'es', gender: '', engine: voice.split('@')[1] });
    const withCloned = (over: Partial<StoryVoices> = {}) =>
      voices({ offered: { female: [option('voices/a.onnx', 'Ana', 'female')], male: [option('voices/m.onnx', 'Mario', 'male')], unspecified: [], chatbox: [cloned('chatbox:marta@qwen3', 'Marta (Qwen3-TTS)'), cloned('chatbox:marta@chatterbox', 'Marta (Chatterbox)')] }, ...over });

    it('offers the cloned voices as the last group of every member, whatever their gender, with the engine and the group in the label', async () => {
      const { cmp } = await open(withCloned());
      for (const name of ['Luna', 'Teo']) {
        const labels = (cmp['cards']().get(name).schema.fields as { key: string; options?: { label: string }[] }[]).find((f) => f.key === 'voice')!.options!.map((o) => o.label);
        expect(labels.slice(-2)).toEqual(['Marta (Qwen3-TTS, cloned voice)', 'Marta (Chatterbox, cloned voice)']);
      }
    });

    it('saves a cloned voice as any other voice, with the others as they were, and says nothing of the service while no cloned voice is in use', async () => {
      const { calls, cmp, el } = await open(withCloned());
      expect(q(el, 'voices-service')).toBeNull();
      expect(calls).not.toContain('loadVoiceService');
      await cmp['pick'](member('Luna'), { voice: 'chatbox:marta@qwen3' });
      expect(calls.find((c) => c.startsWith('saveVoices'))).toBe('saveVoices {"Luna":{"voice":"chatbox:marta@qwen3"}}');
    });

    it('reads the service when a member uses a cloned voice, says it is stopped and starts it from the button, then says it runs and is slow on the processor', async () => {
      const used = withCloned({ members: [member('Luna', { gender: 'female', voice: { voice: 'chatbox:marta@qwen3', speaker: null }, label: 'Marta (Qwen3-TTS)' }), member('Teo', { gender: 'male' })] });
      const { calls, el, fixture, store } = await open(used);
      expect(calls).toContain('loadVoiceService');
      expect(text(el, 'voices-service-text')).toContain('voice service is stopped');
      expect(q(el, 'voices-service-start')).not.toBeNull();
      q(el, 'voices-service-start')!.click();
      await settle(fixture);
      expect(calls).toContain('startVoiceService');
      expect(text(el, 'voices-service-text')).toBe('The voice service is running.');
      expect(q(el, 'voices-service-start')).toBeNull();
      expect(q(el, 'voices-service-slow')).toBeNull();
      q(el, 'voices-service-stop')!.click();
      await settle(fixture);
      expect(calls).toContain('stopVoiceService');
      expect(q(el, 'voices-service-start')).not.toBeNull();
      q(el, 'voices-service-start')!.click();
      await settle(fixture);
      store.voiceService.set({ available: true, reason: '', detail: '', running: true, onProcessor: true, engines: [] });
      await settle(fixture);
      expect(text(el, 'voices-service-slow')).toContain('2 to 3 seconds');
    });

    it('says the reason and offers no start when the service is not installed', async () => {
      const used = withCloned({ members: [member('Luna', { voice: { voice: 'chatbox:marta@qwen3', speaker: null }, label: 'Marta' })] });
      const { el } = await open(used, { port: { loadVoiceService: () => of({ available: false, reason: 'no_service', detail: 'run scripts/get-services.sh', running: false, onProcessor: false, engines: [] }) } });
      expect(text(el, 'voices-service-text')).toContain('run scripts/get-services.sh');
      expect(q(el, 'voices-service-start')).toBeNull();
    });

    it('says the reason and offers no start when no engine has its models, and the server\'s words when starting fails', async () => {
      const used = withCloned({ members: [member('Luna', { voice: { voice: 'chatbox:marta@qwen3', speaker: null }, label: 'Marta' })] });
      const none = await open(used, { port: { loadVoiceService: () => of({ available: false, reason: 'no_weights', detail: 'fetch the models', running: false, onProcessor: false, engines: [{ name: 'qwen3', installed: false }] }) } });
      expect(text(none.el, 'voices-service-text')).toContain('fetch the models');
      expect(q(none.el, 'voices-service-start')).toBeNull();
    });

    it('says the server\'s words when the service does not start and offers to try again', async () => {
      const used = withCloned({ members: [member('Luna', { voice: { voice: 'chatbox:marta@qwen3', speaker: null }, label: 'Marta' })] });
      const { el, fixture } = await open(used, { port: { startVoiceService: () => throwError(() => new StoryFailed('refused', 422, 'chatbox cannot be started: no models')) } });
      q(el, 'voices-service-start')!.click();
      await settle(fixture);
      expect(text(el, 'voices-service-text')).toContain('did not start: chatbox cannot be started: no models');
      expect(q(el, 'voices-service-start')).not.toBeNull();
    });

    it('lists the cloned voices the story names that this machine lacks, and nothing otherwise', async () => {
      const { el } = await open(withCloned(), { current: story({ missingVoices: ['marta', 'john'] }) });
      expect(text(el, 'voices-missing-cloned')).toContain('marta, john');
    });

    it('says nothing of missing cloned voices when the story names none', async () => {
      const { el } = await open(withCloned());
      expect(q(el, 'voices-missing-cloned')).toBeNull();
    });

    it('still offers installing a Piper voice when only cloned voices are installed and someone needs one', async () => {
      const onlyCloned = voices({ offered: { female: [], male: [], unspecified: [], chatbox: [cloned('chatbox:marta@qwen3', 'Marta (Qwen3-TTS)')] }, missing: ['Luna'], install: [{ id: 'piper-es', label: 'Ana', language: 'es', gender: 'female', install: 'POST /api/downloads' }] });
      const { el } = await open(onlyCloned);
      expect(all(el, 'voices-install').length).toBe(1);
    });
  });
});
