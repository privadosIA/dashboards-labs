// The voices and the prompts of a story, as the contract says (`StoryVoicesView`, `StoryPrompts`, `StoryShot`): the pure part of the mock, so a test can name what it makes.
// The voices are a small table of Piper voices (two languages, one with two speakers, one whose card says no gender) and a catalog of two more that are not installed and
// that a download installs. `MOCK_VOICES=none` leaves no voice installed. A line takes its words times 0.4 s plus half a second to say, a shot is cut between lines when it
// would pass ten seconds, and a change of voice does not change a time (the mock speaks every voice at the same speed): the cutting changes only when voices are given or
// taken away. The prompts of a shot are a script of its action, who is in it and the look of the treatment, put at the end once.

export const MAX_SHOT_SECONDS = 10;
const PAUSE = 0.3;
export const MAX_ON_SCREEN = 4;
export const SHOT_SIZES = ['wide', 'medium', 'close', 'detail'];

/** The Piper voices a server has installed (a card says the gender of each speaker, or nothing). */
export const VOICES = [
  { voice: 'voices/es_ES-sharvard-medium.onnx', language: 'es', name: 'Sharvard (es_ES)', speakers: [{ gender: 'female' }, { gender: 'male' }] },
  { voice: 'voices/es_MX-ald-medium.onnx', language: 'es', name: 'Ald (es_MX)', speakers: [{ gender: 'male' }] },
  { voice: 'voices/es_ES-carlfm-x_low.onnx', language: 'es', name: 'Carlfm (es_ES)', speakers: [{}] },
  { voice: 'voices/en_US-lessac-medium.onnx', language: 'en', name: 'Lessac (en_US)', speakers: [{ gender: 'female' }] },
  { voice: 'voices/en_US-ryan-high.onnx', language: 'en', name: 'Ryan (en_US)', speakers: [{ gender: 'male' }] },
  { voice: 'voices/en_GB-alan-low.onnx', language: 'en', name: 'Alan (en_GB)', speakers: [{ gender: 'male' }] },
];

/** The voices of the catalog that are not installed: a download of the entry installs one. */
export const CATALOG_VOICES = [
  { id: 'piper-es_ES-davefx-medium', voice: 'voices/es_ES-davefx-medium.onnx', language: 'es', name: 'Davefx (es_ES)', gender: 'male', speakers: [{ gender: 'male' }] },
  { id: 'piper-en_US-amy-medium', voice: 'voices/en_US-amy-medium.onnx', language: 'en', name: 'Amy (en_US)', gender: 'female', speakers: [{ gender: 'female' }] },
];

const NONE = () => process.env.MOCK_VOICES === 'none';
export const languageOf = (code) => String(code ?? 'en').slice(0, 2).toLowerCase();

/** The voices installed now: the table (unless `MOCK_VOICES=none`) and the catalog entries a finished download installed. */
export function installedVoices(db) {
  const done = new Set((db.downloads ?? []).filter((d) => d.state === 'succeeded').map((d) => d.name));
  return [...(NONE() ? [] : VOICES), ...CATALOG_VOICES.filter((v) => done.has(v.id))];
}

/** A voice and one of its speakers as a person can choose it. A voice that holds several lists each; the first speaker has no `speaker` field. */
export function candidatesOf(voices, language) {
  return voices
    .filter((v) => v.language === language)
    .flatMap((v) =>
      v.speakers.map((sp, i) => ({
        voice: v.voice,
        ...(i > 0 ? { speaker: i } : {}),
        ...(sp.gender ? { gender: sp.gender } : {}),
        language: v.language,
        label: v.speakers.length > 1 ? `${v.name}, speaker ${i + 1}` : v.name,
      })),
    );
}

/** The installed voices of the language, apart by the gender their card says. */
export function offeredOf(voices, language) {
  const all = candidatesOf(voices, language);
  return { female: all.filter((c) => c.gender === 'female'), male: all.filter((c) => c.gender === 'male'), unspecified: all.filter((c) => !c.gender) };
}

/** What a voice is called, for a member's `label`. */
export function labelOf(voices, choice) {
  const found = candidatesOf(voices, languageOf(choice.voice.split('/').pop()?.slice(0, 2))).find((c) => c.voice === choice.voice && (c.speaker ?? 0) === (choice.speaker ?? 0));
  return found?.label ?? choice.voice;
}

/** The voices of the catalog in this language that are not installed, each with the request that installs it. */
export function installHints(voices, language) {
  const have = new Set(voices.map((v) => v.voice));
  return CATALOG_VOICES.filter((v) => v.language === language && !have.has(v.voice)).map((v) => ({
    id: v.id,
    name: v.name,
    gender: v.gender,
    install: `POST /api/downloads {"id": "${v.id}"}`,
  }));
}

/** How long a line takes to say. */
export const lineSeconds = (text) => Math.round((0.5 + String(text ?? '').trim().split(/\s+/).filter(Boolean).length * 0.4) * 10) / 10;

/** The parts a beat's lines are cut into: a shot never passes ten seconds unless a single line does; the cut falls between lines. */
export function cutLines(lines) {
  const parts = [];
  let current = [];
  let seconds = 0;
  for (const line of lines) {
    const t = lineSeconds(line?.text) + PAUSE;
    if (current.length && seconds + t > MAX_SHOT_SECONDS) {
      parts.push(current);
      current = [];
      seconds = 0;
    }
    current.push(line);
    seconds += t;
  }
  if (current.length) parts.push(current);
  return parts;
}

export const sceneIdOf = (beat, part, parts) => `b${String(beat + 1).padStart(2, '0')}${parts > 1 ? String.fromCharCode(96 + part) : ''}`;

/** A WAV a browser can play: a short tone whose pitch comes from the voice, so two voices do not sound the same. */
export function wavOf(voice, speaker = 0) {
  const rate = 8000;
  const samples = Math.round(rate * 0.35);
  const pitch = 220 + ([...voice].reduce((n, c) => n + c.charCodeAt(0), 0) % 7) * 40 + speaker * 90;
  const data = Buffer.alloc(samples * 2);
  for (let i = 0; i < samples; i++) data.writeInt16LE(Math.round(Math.sin((2 * Math.PI * pitch * i) / rate) * 9000 * Math.min(1, (samples - i) / 400)), i * 2);
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

/** The look put at the end of an image prompt, once. */
export const lookText = (look) => [look?.palette, look?.lens, look?.era, look?.grain].filter(Boolean).join(', ');

/**
 * What the director writes for a shot. A shot where someone speaks is never wide, only the people of the shot are shown and at most four. `[prompts-fault]` in the text of the story
 * makes the director leave the look out of the first shot (the check finds it: `review`), `[prompts-fallback]` makes the fallback write the first shot.
 */
export function writeShotPrompts(shot, ctx, ordinal) {
  const people = (shot.who ?? []).slice(0, MAX_ON_SCREEN);
  const speaks = (shot.lines ?? []).length > 0;
  const look = lookText(ctx.look);
  const text = ctx.text ?? '';
  const faulty = text.includes('[prompts-fault]') && ordinal === 0;
  const fallback = text.includes('[prompts-fallback]') && ordinal === 0;
  const who = people.length ? `${people.join(' and ')}, ` : '';
  const base = `${who}${String(shot.action ?? '').replace(/\.$/, '')}, at ${shot.place_name || 'the place'}`;
  const shotSize = speaks ? 'medium' : SHOT_SIZES[ordinal % 2 === 0 ? 0 : 1];
  return {
    image_prompt: faulty ? base : `${base}. ${look}`,
    video_prompt: speaks ? `${people[0] ?? 'the person'} speaks, a slight movement of the head` : 'a slow movement across the place',
    camera: speaks ? 'static, at eye level' : 'slow push in',
    shot_size: shotSize,
    set: shot.place_name ?? '',
    energy: speaks ? 'calm' : 'quiet',
    cast: people,
    singer_on_camera: false,
    continuity_note: ordinal === 0 ? '' : `the same look as the shot before`,
    by: fallback ? 'fallback' : 'director',
    ...(fallback ? { note: 'the director gave no answer for this shot: this one is written from the scene by a plain rule' } : {}),
    review: faulty ? ['the image prompt does not end with the look of the treatment'] : [],
  };
}
