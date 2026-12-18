// The library of reference voices (`/api/voices/chatbox`) and the Chatbox service that speaks them (Chatterbox and Qwen3-TTS), as the server answers them.
// The mock keeps the metadata of a voice and never the audio: a clip is checked by its size (under 32 bytes is not audio) and its length is read from a marker
// `LEN=<seconds>` in its first bytes (a clip with none lasts ten seconds), so a clip that is too short or too long can be tried. `MOCK_CHATBOX=none|chatterbox|qwen3`
// chooses the engines that have their models (both by default); `MOCK_CHATBOX_GPU=cpu` makes the service run on the processor. The server never starts the service by itself (as for HeartMuLa and DiffRhythm2): an
// upload or a preview with it stopped is a `503` with `reason: not_running`, and only `POST /api/music/engines/chatbox/start` starts it.

export const ENGINES = ['chatterbox', 'qwen3'];
export const ENGINE_LABEL = { chatterbox: 'Chatterbox', qwen3: 'Qwen3-TTS' };
const PORT = 4670;
const MAX_CLIP = 32 * 1024 * 1024;
const ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;

/** The engines whose models are in place. */
export const installedEngines = () => {
  const only = process.env.MOCK_CHATBOX;
  return only === 'none' || only === 'noservice' ? [] : only === 'chatterbox' || only === 'qwen3' ? [only] : [...ENGINES];
};

const state = (db) => (db.chatbox ??= { voices: {}, running: false });
/** An error body as the server writes a refusal: with the `reason` of a service that cannot speak. */
export const unavailable = (status, code, message, reason) => [status, { error: { code, message, ...(reason ? { reason } : {}) } }];
export const NOT_RUNNING = 'the chatbox service is not running: start it from the Environment screen';
const NO_SERVICE = 'the service is not installed: run scripts/get-services.sh';
const NO_MODELS = 'no engine of the voice service has its models: fetch them with tools/fetch_models.sh (Chatterbox) or tools/fetch_qwen3.sh (Qwen3-TTS) into models/chatbox/';

/** The service as `GET /api/music/engines` gives it (the `chatbox` entry) and as `service` of the library. */
export function serviceOf(db) {
  const gpu = process.env.MOCK_CHATBOX_GPU === 'cpu' ? -1 : 0;
  const running = state(db).running;
  const container = running ? { state: 'running', gpu, port: PORT } : { state: 'stopped' };
  if (process.env.MOCK_CHATBOX === 'noservice') return { available: false, mode: 'local', reason: 'no_service', detail: NO_SERVICE, version: '1', container };
  if (installedEngines().length === 0) return { available: false, mode: 'local', reason: 'no_weights', detail: NO_MODELS, version: '1', container };
  if (!running) return { available: false, mode: 'local', reason: 'not_running', detail: NOT_RUNNING, version: '1', container };
  return { available: true, mode: 'local', version: '1', container };
}

/** The voices of the library, by id. */
export const libraryOf = (db) => Object.values(state(db).voices).sort((a, b) => a.id.localeCompare(b.id));

const view = (v) => ({ id: v.id, name: v.name, language: v.language, engine: v.engine, has_transcript: v.has_transcript, valid: true, consent_at: v.consent_at });

/** `chatbox:<id>` or `chatbox:<id>@<engine>`; null for any other voice. */
export function parseCloned(voice) {
  const m = /^chatbox:([^@]+)(?:@(.+))?$/.exec(String(voice ?? ''));
  return m ? { id: m[1], engine: m[2] ?? null } : null;
}
export const isCloned = (voice) => parseCloned(voice) !== null;

/** Why a cloned voice cannot be used (`null` when it can): not in the library, or its engine has no models. */
export function clonedIssue(db, voice) {
  const p = parseCloned(voice);
  if (!p) return null;
  const found = state(db).voices[p.id];
  if (!found) return { kind: 'missing', message: `the voice ${voice} is not in the library of reference voices` };
  const engine = p.engine ?? found.engine;
  if (!ENGINES.includes(engine)) return { kind: 'missing', message: `the engine "${engine}" does not exist` };
  if (!installedEngines().includes(engine)) return { kind: 'no_models', message: `the engine ${ENGINE_LABEL[engine]} of ${voice} has no models: ${NO_MODELS}` };
  return null;
}

/** What a member shows for a cloned voice, as the server writes it: "Marta (Qwen3-TTS)". */
export function clonedLabel(db, voice) {
  const p = parseCloned(voice);
  const found = p && state(db).voices[p.id];
  return found ? `${found.name} (${ENGINE_LABEL[p.engine ?? found.engine]})` : voice;
}

/** The voices of the library in the story's language, one for each engine whose models are in place. */
export function clonedCandidates(db, language) {
  return libraryOf(db)
    .filter((v) => v.language.slice(0, 2).toLowerCase() === language)
    .flatMap((v) => installedEngines().map((engine) => ({ voice: `chatbox:${v.id}@${engine}`, engine, language: v.language, label: `${v.name} (${ENGINE_LABEL[engine]})` })));
}

/** The cloned voices that a story names and the library no longer has. */
export const missingCloned = (db, voices) =>
  [...new Set(Object.values(voices ?? {}).map((v) => parseCloned(v?.voice)).filter((p) => p && !state(db).voices[p.id]).map((p) => p.id))];

/** Why a cloned voice cannot be spoken now (`null` when the service runs and an engine has its models). */
export const cannotSpeak = (db) => {
  if (process.env.MOCK_CHATBOX === 'noservice') return unavailable(503, 'unavailable', NO_SERVICE, 'no_service');
  if (installedEngines().length === 0) return unavailable(503, 'unavailable', NO_MODELS, 'no_weights');
  return state(db).running ? null : unavailable(503, 'unavailable', NOT_RUNNING, 'not_running');
};

export const startService = (db, save) => {
  state(db).running = true;
  save();
};

/** The fields and the clip of a `multipart/form-data` body. */
export function readForm(body) {
  const type = body?.type ?? '';
  const boundary = /boundary=("?)([^";]+)\1/.exec(type)?.[2];
  if (!boundary || !body?.buffer) return null;
  const fields = {};
  const files = {};
  const raw = body.buffer;
  const delimiter = Buffer.from(`--${boundary}`);
  let at = raw.indexOf(delimiter);
  while (at >= 0) {
    const next = raw.indexOf(delimiter, at + delimiter.length);
    if (next < 0) break;
    const part = raw.subarray(at + delimiter.length + 2, next - 2); // after the CRLF of the delimiter, before the CRLF that precedes the next
    const split = part.indexOf('\r\n\r\n');
    if (split >= 0) {
      const head = part.subarray(0, split).toString('latin1');
      const data = part.subarray(split + 4);
      const name = /name="([^"]*)"/.exec(head)?.[1];
      if (name) {
        if (/filename="/.test(head)) files[name] = data;
        else fields[name] = data.toString('utf8');
      }
    }
    at = next;
  }
  return { fields, files };
}

const lengthOf = (clip) => {
  const m = /LEN=(\d+(?:\.\d+)?)/.exec(clip.subarray(0, 96).toString('latin1'));
  return m ? Number(m[1]) : 10;
};

/** The routes of the library, with the helpers the server gives them (`err` builds a refusal). */
export function chatboxHandlers({ db, save, ts, err }) {
  const library = () => ({
    service: serviceOf(db),
    engines: ENGINES.map((name) => ({ name, installed: installedEngines().includes(name) })),
    voices: libraryOf(db).map(view),
  });
  return {
    'GET /api/voices/chatbox': () => [200, library()],

    'PUT /api/voices/chatbox/{id}': ({ params, body }) => {
      const form = readForm(body);
      if (!form) return err(400, 'invalid_request', 'the body is multipart/form-data with clip, name, language, engine, transcript and consent');
      const { fields, files } = form;
      const id = params.id;
      if (!ID_RE.test(id)) return err(422, 'validation_failed', `id: "${id}" is not an id (lowercase letters, digits and "-", at most 64)`);
      if (fields.consent !== 'true') return err(422, 'validation_failed', 'consent: the voice must be yours or its owner must have agreed (consent=true)');
      const name = String(fields.name ?? '').trim();
      if (!name || name.length > 100) return err(422, 'validation_failed', 'name: 1 to 100 characters');
      const language = String(fields.language ?? '').trim().toLowerCase();
      if (!/^[a-z]{2,3}(-[a-z0-9]+)?$/.test(language)) return err(422, 'validation_failed', `language: "${fields.language ?? ''}" is not a language code (es, en...)`);
      const engine = fields.engine || 'chatterbox';
      if (!ENGINES.includes(engine)) return err(422, 'validation_failed', `engine: "${engine}" is not chatterbox or qwen3`);
      const transcript = String(fields.transcript ?? '').trim();
      if (transcript.length > 1000) return err(422, 'validation_failed', 'transcript: up to 1000 characters');
      const clip = files.clip;
      if (!clip) return err(422, 'validation_failed', 'clip: the audio of the voice');
      if (clip.length > MAX_CLIP) return err(413, 'payload_too_large', 'the clip is over 32 MB');
      if (clip.length < 32) return err(422, 'validation_failed', 'clip: the file is not audio');
      const seconds = lengthOf(clip);
      if (seconds < 3 || seconds > 30) return err(422, 'validation_failed', `clip: it lasts ${seconds} seconds and must last 3 to 30 (the clip is not cut: choose the part that is the voice)`);
      const stopped = cannotSpeak(db);
      if (stopped) return stopped;
      const had = state(db).voices[id];
      state(db).voices[id] = { id, name, language, engine, has_transcript: transcript.length > 0, consent_at: ts() };
      save();
      return [had ? 200 : 201, view(state(db).voices[id])];
    },

    'DELETE /api/voices/chatbox/{id}': ({ params }) => {
      if (!state(db).voices[params.id]) return err(404, 'not_found', `no voice "${params.id}" in the library`);
      delete state(db).voices[params.id];
      save();
      return [204, null];
    },
  };
}
