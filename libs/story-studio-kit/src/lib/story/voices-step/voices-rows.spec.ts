import type { StoryVoices, VoiceMember, VoiceOption } from '@lab/story-kit';

import { choiceOf, chosen, currentOf, installable, keyOf, mapWith, optionsOf, sizeOf, speakers, usesCloned } from './voices-rows';

const option = (voice: string, label: string, gender: VoiceOption['gender'], speaker: number | null = null): VoiceOption => ({ voice, speaker, label, language: 'es', gender, engine: '' });
const member = (name: string, over: Partial<VoiceMember> = {}): VoiceMember => ({ name, gender: '', speaks: true, voice: null, label: '', sample: 'hola', ...over });
const voices = (over: Partial<StoryVoices> = {}): StoryVoices => ({
  language: 'es',
  members: [member('Luna', { gender: 'female' }), member('Teo')],
  offered: {
    female: [option('voices/a.onnx', 'A', 'female'), option('voices/s.onnx', 'S', 'female', 0), option('voices/s.onnx', 'S, speaker 2', 'male', 1)],
    male: [option('voices/m.onnx', 'M', 'male')],
    unspecified: [option('voices/u.onnx', 'U', '')],
    chatbox: [],
  },
  missing: [],
  install: [],
  notes: [],
  faults: [],
  ...over,
});
const names = { other: 'other voices', unspecified: 'no gender', cloned: 'cloned voice' };

describe('the value of a voice', () => {
  it('is the voice alone, or the voice and its speaker, and reads back', () => {
    expect(keyOf('voices/a.onnx', null)).toBe('voices/a.onnx');
    expect(keyOf('voices/s.onnx', 1)).toBe('voices/s.onnx#1');
    expect(keyOf('voices/s.onnx', 0)).toBe('voices/s.onnx#0');
    expect(choiceOf('voices/a.onnx')).toEqual({ voice: 'voices/a.onnx' });
    expect(choiceOf('voices/s.onnx#1')).toEqual({ voice: 'voices/s.onnx', speaker: 1 });
    expect(choiceOf('')).toBeNull();
    expect(currentOf(member('Luna', { voice: { voice: 'voices/s.onnx', speaker: 1 } }))).toBe('voices/s.onnx#1');
    expect(currentOf(member('Teo'))).toBe('');
  });
});

describe('the options of a card', () => {
  it('lists the voices of their gender first, then the ones with no gender and then the rest under their group', () => {
    const o = optionsOf(voices(), 'female', names);
    expect(o.map((x) => x.label)).toEqual(['A', 'S', 'S, speaker 2', 'U (no gender)', 'M (other voices)']);
    expect(o.map((x) => x.value)).toEqual(['voices/a.onnx', 'voices/s.onnx#0', 'voices/s.onnx#1', 'voices/u.onnx', 'voices/m.onnx']);
    expect(optionsOf(voices(), 'male', names).map((x) => x.label)).toEqual(['M', 'U (no gender)', 'A (other voices)', 'S (other voices)', 'S, speaker 2 (other voices)']);
  });

  it('lists the three groups alike for someone whose gender the story does not say', () => {
    expect(optionsOf(voices(), '', names).map((x) => x.label)).toEqual(['A', 'S', 'S, speaker 2', 'M', 'U']);
  });

  it('offers nothing when no voice is installed', () => {
    expect(optionsOf(voices({ offered: { female: [], male: [], unspecified: [], chatbox: [] } }), 'female', names)).toEqual([]);
  });
});

describe('what goes to the server', () => {
  it('is every member\'s voice with the change on top, and leaves out who has none', () => {
    const v = voices({ members: [member('Luna', { voice: { voice: 'voices/a.onnx', speaker: null } }), member('Teo'), member('Ana', { voice: { voice: 'voices/s.onnx', speaker: 1 } })] });
    expect(mapWith(v, 'Teo', 'voices/m.onnx')).toEqual({ Luna: { voice: 'voices/a.onnx' }, Teo: { voice: 'voices/m.onnx' }, Ana: { voice: 'voices/s.onnx', speaker: 1 } });
    expect(mapWith(v, 'Luna', '')).toEqual({ Ana: { voice: 'voices/s.onnx', speaker: 1 } });
  });
});

describe('the state of the step', () => {
  it('has the members who speak, says whether every voice is chosen and lists the voices to install only while somebody lacks one', () => {
    const none = voices({ members: [member('Luna'), member('Mute', { speaks: false })] });
    expect(speakers(none).map((m) => m.name)).toEqual(['Luna']);
    expect(chosen(none)).toBe(false);
    const given = voices({ members: [member('Luna', { voice: { voice: 'voices/a.onnx', speaker: null } }), member('Mute', { speaks: false })] });
    expect(chosen(given)).toBe(true);
    expect(chosen({ ...given, faults: ['same voice'] })).toBe(false);
    expect(chosen(voices({ members: [] }))).toBe(false);
    const install = [{ id: 'p', label: 'P', language: 'es', gender: '' as const, install: 'POST /api/downloads' }];
    const empty = { female: [], male: [], unspecified: [], chatbox: [] };
    expect(installable(voices({ offered: empty, missing: ['Luna'], install }))).toEqual(install);
    expect(installable(voices({ offered: empty, missing: [], install }))).toEqual(install);
    // the server also names the members who wait to be given a voice while voices are installed: there is nothing to install then
    expect(installable(voices({ missing: ['Luna'], install }))).toEqual([]);
    expect(installable(voices({ offered: empty, missing: [], install, members: [member('Mute', { speaks: false })] }))).toEqual([]);
  });

  it('writes a size in words', () => {
    expect(sizeOf(0)).toBe('0 B');
    expect(sizeOf(512)).toBe('512 B');
    expect(sizeOf(1536)).toBe('1.5 KB');
    expect(sizeOf(63 * 1024 * 1024)).toBe('63.0 MB');
  });

  it('adds the cloned voices as the last group, for any gender, keyed by the voice alone and with the engine in the label', () => {
    const cloned = { voice: 'chatbox:marta@qwen3', speaker: null, label: 'Marta (Qwen3-TTS)', language: 'es', gender: '' as const, engine: 'qwen3' };
    const v = voices({ offered: { female: [option('voices/a.onnx', 'Ana', 'female')], male: [], unspecified: [], chatbox: [cloned] } });
    for (const gender of ['female', 'male', ''] as const) expect(optionsOf(v, gender, names).at(-1)).toEqual({ value: 'chatbox:marta@qwen3', label: 'Marta (Qwen3-TTS, cloned voice)' });
    expect(keyOf('chatbox:marta@qwen3', 0)).toBe('chatbox:marta@qwen3');
    expect(choiceOf('chatbox:marta@qwen3')).toEqual({ voice: 'chatbox:marta@qwen3' });
  });

  it('knows a member uses a cloned voice, and does not count the cloned voices as an installed Piper voice', () => {
    const used = voices({ members: [member('Luna', { voice: { voice: 'chatbox:marta@qwen3', speaker: null } })] });
    expect(usesCloned(used)).toBe(true);
    expect(usesCloned(voices())).toBe(false);
    const only = voices({ offered: { female: [], male: [], unspecified: [], chatbox: [{ voice: 'chatbox:marta@qwen3', speaker: null, label: 'M', language: 'es', gender: '' as const, engine: 'qwen3' }] }, missing: ['Luna'], install: [{ id: 'p', label: 'P', language: 'es', gender: '' as const, install: 'POST' }] });
    expect(installable(only)).toHaveLength(1);
  });
});
