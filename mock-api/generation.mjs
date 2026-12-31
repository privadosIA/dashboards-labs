// The generation operations of the server, simulated: `GET /api/generation/options`, `POST/GET/DELETE /api/generations`
// and `POST/GET/DELETE /api/image-edits`. The refusals are the server's (same limits, from the same fixtures as the
// options). The state of a generation is derived from the clock: one step queued, eight running, then done, so nothing
// has to be cancelled when it is deleted and a restarted mock keeps counting. A prompt with `[fail]` ends failed.
import { randomBytes } from 'node:crypto';
import { readClientPatch } from './clients.mjs';
import * as fx from './fixtures.mjs';
import { IDEOGRAM_MODEL_ID, imageModelsOf as ideogramModelsOf } from './ideogram.mjs';
import { NO_ADULT_MODEL_IDS, imageModelsWithLicences, videoOptionsOf } from './licences.mjs';

/** The image models as the server lists them: Ideogram first, then the others with the licences they still wait for. */
const imageModelsOf = (db, models) => imageModelsWithLicences(db, ideogramModelsOf(db, models));

const RUN_STEPS = 8;
const err = (status, code, message) => [status, { error: { code, message } }];
const invalid = (message) => err(422, 'validation_failed', message);
const unavailable = (message, reason) => [503, { error: { code: 'unavailable', message, ...(reason ? { reason } : {}) } }];

/** The `request` JSON and the `image` file of a multipart body; null when the body is not one. */
export function parseMultipart(buffer, contentType, fileField = 'image') {
  const boundary = /boundary=("?)([^";]+)\1/.exec(contentType ?? '')?.[2];
  if (!boundary || !buffer) return null;
  const fields = {};
  const files = [];
  let image = null;
  const parts = buffer.toString('latin1').split(`--${boundary}`).slice(1, -1);
  for (const part of parts) {
    const cut = part.indexOf('\r\n\r\n');
    if (cut < 0) continue;
    const head = part.slice(0, cut);
    const name = /name="([^"]+)"/.exec(head)?.[1];
    const filename = /filename="([^"]*)"/.exec(head)?.[1];
    const body = part.slice(cut + 4).replace(/\r\n$/, '');
    const file = filename !== undefined ? { field: name, filename, size: body.length, contentType: /content-type:\s*([^\r\n]+)/i.exec(head)?.[1]?.trim() ?? '' } : null;
    if (file) files.push(file);
    if (name === fileField && file) image = file;
    else if (name && !file) fields[name] = Buffer.from(body, 'latin1').toString('utf8');
  }
  return { fields, image, files };
}

/** The state of a generation of the mock as the clock leaves it: queued for one step, running for RUN_STEPS and then done (or failed, when the request asked for it). */
export function generationState(rec, speed) {
  const step = 600 / speed;
  const elapsed = Date.now() - Date.parse(rec.created_at);
  if (elapsed < step) return { state: 'queued', progress: 0 };
  const progress = Math.floor(((elapsed - step) / (step * RUN_STEPS)) * 100);
  if (progress < 100) return { state: 'running', progress: Math.min(99, progress) };
  return rec.fails ? { state: 'failed', progress: 99, error: 'the model ran out of memory (simulated)' } : { state: 'done', progress: 100 };
}

export function generationHandlers({ db, save, ts, speed, fitOfModel = () => undefined }) {
  let counter = Object.keys(db.generations).length + Object.keys(db.edits).length;
  const newId = (prefix) => `${prefix}${ts().replace(/[-:.TZ]/g, '').slice(0, 14)}-${randomBytes(3).toString('hex')}`;

  // queued for one step, running for RUN_STEPS and then done (or failed, when the request asked for it).
  const stateOf = (rec) => generationState(rec, speed);
  const size = (rec, st) => (st.state === 'done' ? rec.bytes : 0);

  // The name a dashboard gives itself (the pattern of the contract); a request without one is `unknown`.
  const CLIENT_PATTERN = /^[a-z0-9-]{1,32}$/;
  const clientOf = (req) => (req.client === undefined ? { name: 'unknown' } : typeof req.client === 'string' && CLIENT_PATTERN.test(req.client) ? { name: req.client } : { error: invalid(`client ${JSON.stringify(req.client)} is not a client name: use ^[a-z0-9-]{1,32}$, one to 32 lowercase letters, digits or hyphens`) });

  function generationView(rec) {
    const st = stateOf(rec);
    const v = { id: rec.id, state: st.state, progress: st.progress, request: rec.request, client: rec.request.client ?? 'unknown', run_id: rec.run_id, clip_seconds: rec.clip_seconds, created_at: rec.created_at, size_bytes: size(rec, st), inputs: rec.inputs ?? [] };
    if (rec.estimate) v.estimate = rec.estimate;
    if (st.state === 'done') v.video = `/api/projects/${rec.id}/artifacts/out/${rec.id}.mp4`;
    if (st.error) v.error = st.error;
    return v;
  }
  function editView(rec) {
    const st = stateOf(rec);
    const v = { id: rec.id, state: st.state, progress: st.progress, request: rec.request, client: rec.request.client ?? 'unknown', run_id: rec.run_id, created_at: rec.created_at, size_bytes: size(rec, st) };
    if (st.state === 'done') {
      v.results = Array.from({ length: rec.request.variants }, (_, i) => ({
        variant: i + 1,
        seed: rec.seed + i,
        image: `/api/projects/${rec.id}/artifacts/out/${rec.id}/imagen_1${rec.request.variants > 1 ? `_v${i + 1}` : ''}.png`,
      }));
    }
    if (st.error) v.error = st.error;
    return v;
  }

  return {
    'GET /api/generation/options': () => {
      const options = fx.generationOptions();
      const models = imageModelsOf(db, fx.IMAGE_MODELS);
      // what the model does on this machine, from the one calculation the catalog uses (an id the catalog does not have carries none)
      const withFit = (list) => list.map((m) => ({ ...m, ...(fitOfModel(m.id) ? { fit: fitOfModel(m.id) } : {}) }));
      return [200, { ...options, video: videoOptionsOf(db, options.video), image_models: withFit(process.env.MOCK_CAST_MODELS === 'none' ? models.map((m) => ({ ...m, text_to_image: false })) : models) }];
    },
    'PATCH /api/generations/{id}': ({ params, body }) => {
      const rec = db.generations[params.id];
      if (!rec) return err(404, 'not_found', `generation "${params.id}" not found`);
      const read = readClientPatch(body);
      if (read.error) return read.error;
      if (['queued', 'running'].includes(stateOf(rec).state)) return err(409, 'conflict', `generation "${params.id}" has an active run`);
      rec.request.client = read.client;
      save();
      return [200, generationView(rec)];
    },
    'DELETE /api/generations/{id}': ({ params }) => {
      if (!db.generations[params.id]) return err(404, 'not_found', `generation "${params.id}" not found`);
      delete db.generations[params.id];
      save();
      return [204];
    },
    // Draws from a text alone (veritmo `add-draw-picture-without-project`): the answer is an image edit, followed and deleted as one. The size goes to the multiple the model takes
    // (64, 16 for the editing ones) and between one multiple and 2048; both sides or none; no strength, there is no picture to start from.
    'POST /api/pictures': ({ body }) => {
      const req = body && typeof body === 'object' && !Array.isArray(body) ? body : null;
      if (!req) return err(400, 'invalid_request', 'the body must be a JSON object');
      const prompt = typeof req.prompt === 'string' ? req.prompt.trim() : '';
      if (!prompt) return invalid('the prompt is blank: say what to draw');
      if (prompt.length > 2000) return invalid('the prompt is longer than 2000 characters');
      const client = clientOf(req);
      if (client.error) return client.error;
      if (req.strength !== undefined) return invalid('strength is not taken: there is no picture to start from');
      const models = imageModelsOf(db, fx.IMAGE_MODELS);
      const model = req.model ? models.find((m) => m.id === req.model) : req.adult === true ? models.find((m) => m.default && !NO_ADULT_MODEL_IDS.includes(m.id)) : models.find((m) => m.default);
      if (!model) return invalid(`model "${req.model}" is unknown: use one of the identifiers of GET /api/generation/options`);
      if (model.id === IDEOGRAM_MODEL_ID && req.adult === true) return invalid('model image-edit-ideogram-4-6-q4 cannot make pictures for adults: its usage policy does not allow lewd content');
      if (NO_ADULT_MODEL_IDS.includes(model.id) && req.adult === true) return invalid(`model ${model.id} cannot make pictures for adults: its acceptable-use policy does not allow obscene content`);
      if (!model.available) return unavailable(`model ${model.id} cannot run now: ${model.reason}${model.hint ? ` ${model.hint}` : ''}`, model.model_missing ? 'model_missing' : undefined);
      if (req.negative_prompt && !model.negative_prompt) return invalid(`model ${model.id} does not take a negative prompt`);
      const variants = req.variants ?? 1;
      if (!Number.isInteger(variants) || variants < 1 || variants > model.max_variants) return invalid(`variants ${variants} is outside what model ${model.id} makes: from 1 to ${model.max_variants}`);
      if (req.seed !== undefined && !(Number.isInteger(req.seed) && req.seed >= 0)) return invalid('seed must be a whole number from 0');
      if ((req.width === undefined) !== (req.height === undefined)) return invalid('width and height go together: give both or neither');
      const step = model.kind === 'instruction' ? 16 : 64;
      const side = (v) => Math.min(2048, Math.max(step, Math.round(v / step) * step));
      if (req.width !== undefined && !(Number.isInteger(req.width) && Number.isInteger(req.height) && req.width >= 1 && req.height >= 1 && req.width <= 8192 && req.height <= 8192)) return invalid('width and height are whole numbers from 1 to 8192');
      const resolved = { model: model.id, prompt, variants, width: req.width === undefined ? 1024 : side(req.width), height: req.height === undefined ? 1024 : side(req.height) };
      if (req.negative_prompt) resolved.negative_prompt = req.negative_prompt;
      if (req.seed !== undefined) resolved.seed = req.seed;
      if (typeof req.adult === 'boolean') resolved.adult = req.adult;
      resolved.client = client.name;
      const id = newId('api-edit-');
      const rec = { id, created_at: ts(), request: resolved, run_id: `run-mock-${++counter}`, seed: req.seed ?? 1000 + counter * 10, bytes: variants * 400_000 };
      db.edits[id] = rec;
      save();
      return [202, editView(rec)];
    },
    'GET /api/image-edits/{id}': ({ params }) => {
      const rec = db.edits[params.id];
      return rec ? [200, editView(rec)] : err(404, 'not_found', `image edit "${params.id}" not found`);
    },
    'PATCH /api/image-edits/{id}': ({ params, body }) => {
      const rec = db.edits[params.id];
      if (!rec) return err(404, 'not_found', `image edit "${params.id}" not found`);
      const read = readClientPatch(body);
      if (read.error) return read.error;
      if (['queued', 'running'].includes(stateOf(rec).state)) return err(409, 'conflict', `image edit "${params.id}" has an active run`);
      rec.request.client = read.client;
      save();
      return [200, editView(rec)];
    },
    'DELETE /api/image-edits/{id}': ({ params }) => {
      if (!db.edits[params.id]) return err(404, 'not_found', `image edit "${params.id}" not found`);
      delete db.edits[params.id];
      save();
      return [204];
    },
  };
}
