import beats from './fixtures/story-beats.json';
import costumes from './fixtures/story-costumes.json';
import film from './fixtures/story-film.json';
import prompts from './fixtures/story-prompts.json';
import left from './fixtures/story-score-left-out.json';
import treatment from './fixtures/story-treatment.json';
import voices from './fixtures/story-voices.json';
import { beatBody, toDownload, toFilm, toStory, toVoiceService, toVoices, toRunId, toSongs, toWriters, treatmentBody } from './server.mapping';

describe('toStory', () => {
  it('reads the treatment written and not approved, with the genders put on the cast', () => {
    const s = toStory(treatment);
    expect(s.next).toBe('approve-treatment');
    expect(s.input).toEqual({ text: 'Luna finds a letter under the door and goes to the pier with Teo.', mode: 'narrative', seconds: null, language: 'es' });
    expect(s.treatment).toMatchObject({ logline: 'Two siblings find a letter and walk to the pier.', arc: 'From doubt to relief.', by: 'director', approved: false, castApproved: false, sets: ['a hallway at night', 'the pier in the rain'] });
    expect(s.treatment?.look).toEqual({ era: 'today', grain: 'film grain', lens: '35 mm', palette: 'warm greys' });
    expect(s.treatment?.cast.map((m) => [m.name, m.gender, m.reference])).toEqual([['Luna', 'female', ''], ['Teo', 'male', '']]);
    expect(s.treatment?.costumes).toMatchObject([{ member: 'Luna', look: 'a yellow raincoat', place: 'the pier in the rain', reference: '' }]);
    expect(s.working).toEqual({ task: 'treatment', done: 0, of: 0, seconds: 0.000246806 });
    expect(s.plan).toBeNull();
    expect(s.score).toBeNull();
  });

  it('reads the beats with their lines, and the shots as the server cuts them', () => {
    const s = toStory(beats);
    expect(s.next).toBe('approve-beats');
    expect(s.plan?.approved).toBe(false);
    expect(s.plan?.beats.map((b) => [b.place, b.who, b.lines.length, b.seconds])).toEqual([[0, ['Luna', 'Teo'], 2, null], [1, ['Luna'], 1, null], [1, ['Luna'], 0, 5]]);
    expect(s.plan?.beats[0].lines[1]).toEqual({ who: 'Teo', text: 'No lo sé, ábrelo.' });
    expect(s.shots.map((x) => [x.scene, x.beat, x.part, x.placeName])).toEqual([['b01', 0, 0, 'a hallway at night'], ['b02', 1, 0, 'the pier in the rain'], ['b03', 2, 0, 'the pier in the rain']]);
    expect(s.seconds).toBeCloseTo(12.75, 1);
  });

  it('keeps what the person asked to be drawn, and sends it back when the treatment is saved', () => {
    const raw = { ...costumes, treatment: { ...costumes.treatment, cast: [{ ...costumes.treatment.cast[0], reference_source: 'own', reference_prompt: 'in a red coat' }, costumes.treatment.cast[1]] } };
    const t = toStory(raw).treatment!;
    expect(t.cast[0]).toMatchObject({ referenceSource: 'own', referencePrompt: 'in a red coat' });
    expect(t.cast[1].referencePrompt).toBeUndefined();
    expect(treatmentBody(t)['cast']).toEqual([expect.objectContaining({ name: 'Luna', reference_prompt: 'in a red coat', reference_source: 'own' }), expect.not.objectContaining({ reference_prompt: expect.anything() })]);
  });

  it('reads the pictures of the cast and of the costumes once they are made', () => {
    const t = toStory(costumes).treatment;
    expect(t?.cast.map((m) => [m.name, m.reference, m.referenceModel, m.referenceSource])).toEqual([['Luna', 'luna.png', 'the-default', 'generated'], ['Teo', 'teo.png', 'the-default', 'generated']]);
    expect(t?.costumes[0]).toMatchObject({ reference: 'luna-the-pier-in-the-rain-c41886fb22.png', referenceSource: 'redrawn' });
    expect(toStory(costumes).voices).toEqual({ Luna: { voice: 'voices/es_AR-daniela-high.onnx', speaker: null }, Teo: { voice: 'voices/es_ES-davefx-medium.onnx', speaker: null } });
  });

  it('reads the prompts by scene, with who wrote each one', () => {
    const s = toStory(prompts);
    expect(s.next).toBe('project');
    expect(Object.keys(s.prompts)).toEqual(['b01', 'b02', 'b03']);
    expect(s.prompts['b01']).toMatchObject({ scene: 'b01', camera: 'static', shotSize: 'medium', cast: ['Luna', 'Teo'], by: 'director', videoPrompt: 'a slow push-in', review: [] });
    expect(toStory(left).prompts['b02'].by).toBe('user');
  });

  it('reads why there is no music', () => {
    const s = toStory(left);
    expect(s.score).toMatchObject({ generate: true, runId: '' });
    expect(s.score?.left).toMatch(/no music engine/);
  });

  it('keeps one shot for each clip: b01-1 and b01-2 are two, in the order they came', () => {
    const s = toStory({ next: 'prompts', shots: [{ scene: 'b01-1', beat: 0, part: 0, lines: [{ who: 'Luna', text: 'Uno' }], seconds: 4 }, { scene: 'b01-2', beat: 0, part: 1, lines: [{ who: 'Luna', text: 'Dos' }], seconds: 3 }] });
    expect(s.shots.map((x) => [x.scene, x.beat, x.part])).toEqual([['b01-1', 0, 0], ['b01-2', 0, 1]]);
  });

  it('gives every field a default when the answer holds only `next`, and reads a step it does not know as the first', () => {
    const s = toStory({ next: 'beats' });
    expect(s).toEqual({ input: null, treatment: null, plan: null, voices: {}, prompts: {}, missingVoices: [], score: null, shots: [], seconds: 0, faults: [], warnings: [], next: 'beats', working: null });
    expect(toStory({ next: 'something-new' }).next).toBe('story');
    expect(toStory(null).next).toBe('story');
    expect(toStory('nonsense').shots).toEqual([]);
  });

  it('reads the faults and the warnings of the whole story and the review of a beat', () => {
    const s = toStory({ next: 'beats', faults: ['beat 2: Teo is not in it'], warnings: ['Luna has no picture yet'], plan: { beats: [{ action: 'a', place: 0, who: ['Luna'], review: ['Teo is not in it'] }] } });
    expect(s.faults).toEqual(['beat 2: Teo is not in it']);
    expect(s.warnings).toEqual(['Luna has no picture yet']);
    expect(s.plan?.beats[0].review).toEqual(['Teo is not in it']);
  });
});

describe('what is sent back when the person edits', () => {
  it('sends the treatment as it came, with the person\'s change and a field the library does not know', () => {
    const raw = { ...(treatment.treatment as Record<string, unknown>), future_field: { kept: true } };
    const t = toStory({ next: 'treatment', treatment: raw }).treatment!;
    const edited = { ...t, logline: 'Another one.', approved: true };
    const body = treatmentBody(edited);
    expect(body).toMatchObject({ logline: 'Another one.', arc: 'From doubt to relief.', approved: true, cast_approved: false, genders: { Luna: 'female', Teo: 'male' }, sets: ['a hallway at night', 'the pier in the rain'], future_field: { kept: true } });
    expect(body['cast']).toEqual([{ name: 'Luna', description: 'a girl of ten with a yellow raincoat' }, { name: 'Teo', description: 'her older brother in a grey hoodie' }]);
    expect(body['costumes']).toEqual([{ member: 'Luna', look: 'a yellow raincoat', place: 'the pier in the rain' }]);
  });

  it('keeps the pictures of a cast member and of a costume, so the server keeps them', () => {
    const t = toStory(costumes).treatment!;
    const body = treatmentBody(t) as { cast: Record<string, unknown>[]; costumes: Record<string, unknown>[] };
    expect(body.cast[0]).toMatchObject({ name: 'Luna', reference: 'luna.png', reference_model: 'the-default', reference_source: 'generated' });
    expect(body.costumes[0]).toMatchObject({ reference: 'luna-the-pier-in-the-rain-c41886fb22.png', reference_source: 'redrawn' });
  });

  it('sends an emptied text, because it is what the person typed', () => {
    const t = toStory(treatment).treatment!;
    expect(treatmentBody({ ...t, logline: '', cast: t.cast.map((m) => ({ ...m, description: '' })) })).toMatchObject({ logline: '', cast: [{ description: '' }, { description: '' }] });
  });

  it('sends a beat with its lines and what the library does not know, and not its review', () => {
    const b = toStory({ next: 'beats', plan: { beats: [{ action: 'a', place: 1, who: ['Luna'], lines: [{ who: 'Luna', text: 'Hola' }], review: ['x'], mood: 'tense' }] } }).plan!.beats[0];
    expect(beatBody({ ...b, action: 'b' })).toEqual({ action: 'b', place: 1, who: ['Luna'], lines: [{ who: 'Luna', text: 'Hola' }], mood: 'tense' });
    expect(beatBody({ ...b, seconds: 5 })).toMatchObject({ seconds: 5 });
  });
});

describe('toVoices', () => {
  it('reads the voices of the cast and the ones on offer apart by gender', () => {
    const v = toVoices(voices);
    expect(v.language).toBe('es');
    expect(v.members).toEqual([
      { name: 'Luna', gender: 'female', speaks: true, voice: { voice: 'voices/es_AR-daniela-high.onnx', speaker: null }, label: 'es_AR-daniela-high', sample: '¿Quién ha dejado esto aquí en la puerta?' },
      { name: 'Teo', gender: 'male', speaks: true, voice: { voice: 'voices/es_ES-davefx-medium.onnx', speaker: null }, label: 'es_ES-davefx-medium', sample: 'No lo sé, ábrelo.' },
    ]);
    expect(v.offered.female.map((o) => o.label)).toEqual(['es_AR-daniela-high']);
    expect(v.offered.male.map((o) => o.label)).toEqual(['es_MX-ald-medium']);
    expect(v.offered.unspecified).toEqual([{ voice: 'voices/es_ES-davefx-medium.onnx', speaker: null, label: 'es_ES-davefx-medium', language: 'es_ES', gender: '', engine: '' }]);
    expect(v.missing).toEqual([]);
    expect(v.install).toEqual([]);
  });

  it('reads the members with no voice and the voices that can be installed', () => {
    const v = toVoices({ language: 'fr', members: [{ name: 'Luc', speaks: true, gender: 'male' }], offered: { unspoken: [{ voice: 'voices/x.onnx', label: 'x' }] }, missing: ['Luc', { name: 'Zoé' }], install: [{ id: 'voice-fr', name: 'French voice', language: 'fr_FR', install: 'POST /api/downloads {"id": "voice-fr"}' }], notes: ['Luc has none'], faults: ['two members have the same voice'] });
    expect(v.members[0].voice).toBeNull();
    expect(v.missing).toEqual(['Luc', 'Zoé']);
    expect(v.install).toEqual([{ id: 'voice-fr', label: 'French voice', language: 'fr_FR', gender: '', install: 'POST /api/downloads {"id": "voice-fr"}' }]);
    expect(v.offered.unspecified.map((o) => o.voice)).toEqual(['voices/x.onnx']);
    expect(v.notes).toEqual(['Luc has none']);
    expect(v.faults).toEqual(['two members have the same voice']);
  });

  it('reads an answer with nothing in it', () => {
    expect(toVoices({})).toEqual({ language: '', members: [], offered: { female: [], male: [], unspecified: [], chatbox: [] }, missing: [], install: [], notes: [], faults: [] });
  });
});

describe('toFilm', () => {
  it('reads the film of a dry run, with its warnings and why the score was left out', () => {
    const f = toFilm(film);
    expect(f).toMatchObject({ id: 'film', scenes: 3, seconds: 15.9, subtitles: true });
    expect(f.scoreLeftOut).toMatch(/no music engine/);
    expect(f.warnings).toHaveLength(2);
    expect(f.shots[0]).toEqual({ scene: 'b01', beat: 1, place: 'a hallway at night', who: ['Luna', 'Teo'], start: 0, end: 8 });
  });

  it('reads an answer with nothing in it', () => {
    expect(toFilm({})).toEqual({ id: '', scenes: 0, seconds: 0, warnings: [], scoreLeftOut: '', score: '', subtitles: false, dryRun: false, shots: [] });
  });
});

describe('the speaker of a voice, the note of a shot and a download', () => {
  it('reads the speaker of a voice that holds several and leaves null for the first', () => {
    const v = toVoices({ language: 'es', members: [], offered: { female: [{ voice: 'voices/a.onnx', label: 'A', language: 'es', gender: 'female' }, { voice: 'voices/a.onnx', speaker: 1, label: 'A, speaker 2', language: 'es', gender: 'male' }] } });
    expect(v.offered.female.map((o) => o.speaker)).toEqual([null, 1]);
  });

  it('reads the note a shot carries (the fallback says so there) and keeps the fields it does not draw', () => {
    const s = toStory({ next: 'prompts', prompts: { b01: { image_prompt: 'a pier', video_prompt: '', camera: 'static', by: 'fallback', note: 'written by a plain rule', energy: 'calm', singer_on_camera: false, continuity_note: '', review: [] } } });
    expect(s.prompts['b01']).toMatchObject({ by: 'fallback', note: 'written by a plain rule' });
    expect(s.prompts['b01'].extra).toEqual({ energy: 'calm', singer_on_camera: false });
    expect(toStory({ next: 'prompts', prompts: { b02: { image_prompt: 'x' } } }).prompts['b02'].note).toBe('');
  });

  it('reads a download from `{download}` or bare, and a state it does not know is still running', () => {
    expect(toDownload({ download: { id: 'dl-1', state: 'succeeded', name: 'piper-es', bytes: 5, total: 5 } })).toEqual({ id: 'dl-1', state: 'succeeded', name: 'piper-es', bytes: 5, total: 5, error: '' });
    expect(toDownload({ id: 'dl-2', state: 'weird' }).state).toBe('running');
    expect(toDownload({}).id).toBe('');
  });
});

describe('the cloned voices and the voice service', () => {
  it('reads the voices of the library apart, with their engine, and none for an older server', () => {
    const v = toVoices({ language: 'es', members: [], offered: { female: [], chatbox: [{ voice: 'chatbox:marta@qwen3', engine: 'qwen3', label: 'Marta (Qwen3-TTS)', language: 'es' }, { voice: 'chatbox:marta@chatterbox', engine: 'chatterbox', label: 'Marta (Chatterbox)', language: 'es' }] } });
    expect(v.offered.chatbox.map((o) => [o.voice, o.engine, o.gender, o.speaker])).toEqual([['chatbox:marta@qwen3', 'qwen3', '', null], ['chatbox:marta@chatterbox', 'chatterbox', '', null]]);
    expect(toVoices(voices).offered.chatbox).toEqual([]);
  });

  it('reads the cloned voices this machine lacks, as names or as objects, and none when the server says nothing', () => {
    expect(toStory({ next: 'voices', missing_voices: ['marta', { name: 'John' }, { id: 'ana' }, ''] }).missingVoices).toEqual(['marta', 'John', 'ana']);
    expect(toStory({ next: 'voices' }).missingVoices).toEqual([]);
  });

  it('reads the service: whether it can speak, why not, whether it runs and on the processor, and which engines have models', () => {
    const library = { service: { available: false, reason: 'not_running', detail: 'start it', container: { state: 'stopped' } }, engines: [{ name: 'chatterbox', installed: false }, { name: 'qwen3', installed: true }], voices: [] };
    expect(toVoiceService(library)).toEqual({ available: false, reason: 'not_running', detail: 'start it', running: false, onProcessor: false, engines: [{ name: 'chatterbox', installed: false }, { name: 'qwen3', installed: true }] });
    expect(toVoiceService({ service: { available: true, container: { state: 'running', gpu: -1, port: 4670 } }, engines: [] })).toMatchObject({ available: true, running: true, onProcessor: true });
    expect(toVoiceService({})).toMatchObject({ available: false, running: false, onProcessor: false, engines: [] });
  });
});

describe('who can write', () => {
  const providers = {
    providers: [
      { id: 'ollama', name: 'Ollama (built-in)', builtin: true },
      { id: 'openai', name: 'OpenAI', text_model: 'gpt-x', remote: true },
      { id: 'lmstudio', name: 'LM Studio', text_model: 'local-model' },
      { id: 'closed', name: 'Closed', text_model: 'nope', blocked: true },
      { id: 'empty', name: 'No model' },
    ],
  };
  const installed = { default: 'qwen:7b', models: [{ name: 'llama:3b', size_bytes: 2_000_000_000, fits: true }, { name: 'qwen:7b', size_bytes: 4_700_000_000, fits: false, slow_on_cpu: true }] };

  it('gives an option for each installed model of the built-in provider and the text model of the others, and leaves out the blocked ones', () => {
    const w = toWriters(providers, installed);
    expect(w.map((o) => `${o.provider}/${o.model}`)).toEqual(['ollama/llama:3b', 'ollama/qwen:7b', 'openai/gpt-x', 'lmstudio/local-model']);
    expect(w[1]).toEqual({ provider: 'ollama', name: 'Ollama (built-in)', model: 'qwen:7b', remote: false, sizeBytes: 4_700_000_000, fits: false, slowOnCpu: true, isDefault: true });
    expect(w[0]).toMatchObject({ sizeBytes: 2_000_000_000, fits: true, isDefault: false });
    expect(w[2]).toEqual({ provider: 'openai', name: 'OpenAI', model: 'gpt-x', remote: true, isDefault: false });
  });

  it('gives an empty list when the server says nothing', () => {
    expect(toWriters({}, {})).toEqual([]);
    expect(toWriters(null, undefined)).toEqual([]);
  });
});

describe('the songs and the run of the film', () => {
  it('gives each song of the library as an option and leaves out one that cannot be named', () => {
    const songs = toSongs([
      { key: 'a', project: 'mar', track_id: 't1', variant: 1, title: 'Sea', duration: 61.5 },
      { key: 'b', project: 'mar', track_id: 't2', title: '' , audio_seconds: 10 },
      { key: 'c', project: '', track_id: 't3' },
    ]);
    expect(songs).toEqual([
      { project: 'mar', track: 't1', variant: 1, title: 'Sea', seconds: 61.5 },
      { project: 'mar', track: 't2', variant: 0, title: 't2', seconds: 10 },
    ]);
    expect(toSongs({})).toEqual([]);
  });

  it('reads the id of the run', () => {
    expect(toRunId({ run: { id: 'r-1' } })).toBe('r-1');
    expect(toRunId({})).toBe('');
  });

  it('reads the film with its score and whether it was a dry run', () => {
    expect(toFilm({ id: 'mar', scenes: 2, seconds: 8, score: 'sources/score.wav', dry_run: true })).toMatchObject({ score: 'sources/score.wav', dryRun: true });
    expect(toFilm({ id: 'mar' })).toMatchObject({ score: '', dryRun: false });
  });
});
