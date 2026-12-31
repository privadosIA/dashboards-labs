// The movements written for the figure of the drawn videos, simulated: a job that goes by steps, its attempts with their small moving
// pictures, what the person keeps, its file, and the engine with its two models and licences.
//
// `MOCK_NO_GESTURES=1` is an older server, that does not have any of it. `MOCK_NO_GESTURE_ENGINE=1` is one where the engine and its models
// are not installed. `MOCK_NO_ASSISTANT=1` sends the sentence to the model as written. A sentence with "flamenco" comes with an attempt that
// came out wrong, one with "explota" or "crash" fails, and one that names a chair, a piano or a guitar has a movement there already is.
// The job is derived from the clock (`--speed` makes it faster) and is forgotten when the mock stops.
import { fitOf } from './model-fit.mjs';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const err = (status, code, message, reason) => [status, { error: { code, message, ...(reason ? { reason } : {}) } }];
const picture = (n) => readFileSync(resolve(here, `assets/drawn/gesture-${n}.mp4`));
const video = (n) => [200, picture(n), 'video/mp4'];
const off = () => process.env.MOCK_NO_GESTURES === '1';

const WAIT = 2;
/** The first picture of a movement is drawn when it is asked for; after that it is there. */
const FIRST_DRAWING = 4;
const UNDERSTAND = 3;
const MAKE = 8;
const DRAW = 3;
const LOOKS = ['comic', 'diagram', 'miniature'];
const SEEDS = [11, 4242, 90210];
const JOINTS = 30;
const FPS = 30;

/** The motion of a movement that is still: the hips of every moment, then the turns of every moment. */
function stillMotion(seconds) {
  const moments = Math.round(seconds * FPS);
  const floats = new Float32Array(moments * (3 + JOINTS * 4));
  for (let i = moments * 3 + 3; i < floats.length; i += 4) floats[i] = 1;
  return Buffer.from(floats.buffer).toString('base64');
}

const CATALOG = [
  {
    id: 'gesture-kimodo-soma',
    kind: 'gesture',
    name: 'Gestos escritos: modelo de movimiento (Kimodo SOMA)',
    name_en: 'Written movements: motion model (Kimodo SOMA)',
    description: 'Convierte una frase en inglés en un movimiento de la figura. Funciona con kimodo.cpp y necesita también su codificador de texto.',
    description_en: 'Turns a sentence in English into a movement of the figure. It runs on kimodo.cpp and needs its text encoder too.',
    size_bytes: 1_133_166_784,
    files: [{ name: 'kimodo-soma-rp-v1.1-f32.gguf', role: 'model', url: 'https://example.invalid/kimodo-soma' }],
    commercial: 'conditions',
    licence_id: 'nvidia-open-model',
  },
  {
    id: 'gesture-kimodo-encoder',
    kind: 'gesture',
    name: 'Gestos escritos: codificador de texto (Llama 3, Q8)',
    name_en: 'Written movements: text encoder (Llama 3, Q8)',
    description: 'Lee la frase para el modelo de movimiento. Construido con Meta Llama 3.',
    description_en: 'Reads the sentence for the motion model. Built with Meta Llama 3.',
    size_bytes: 8_149_353_806,
    files: [{ name: 'Llama-3-Kimodo-Q8_0.gguf', role: 'text_encoder', url: 'https://example.invalid/llama-3-kimodo' }, { name: 'tokenizer.gguf', role: 'tokenizer', url: 'https://example.invalid/tokenizer' }],
    commercial: 'conditions',
    licence_id: 'llama3-community',
  },
];

const LICENCES = {
  'nvidia-open-model': {
    id: 'nvidia-open-model',
    name: 'NVIDIA Open Model License',
    version: '2025-10-24',
    url: 'https://example.invalid/nvidia-open-model',
    summary: 'Commercial use is allowed and NVIDIA claims nothing over what comes out.',
    commercial: 'conditions',
    policy: 'Its use must be consistent with NVIDIA\'s Trustworthy AI terms.',
    policy_url: 'https://example.invalid/trustworthy-ai',
  },
  'llama3-community': {
    id: 'llama3-community',
    name: 'Meta Llama 3 Community License',
    version: '2024-04-18',
    url: 'https://example.invalid/llama3',
    summary: 'Built with Meta Llama 3. Free to use, including commercially, below 700 million monthly users.',
    commercial: 'conditions',
    policy: 'Its Acceptable Use Policy bars, among other things, unlawful or violent use, harassment and deception.',
    policy_url: 'https://example.invalid/llama3-use-policy',
  },
};

const NAMED = { silla: 'sit', chair: 'sit', piano: 'play', guitarra: 'play', guitar: 'play' };
const OF_THE_LOOK = {
  sit: { name: 'sit', es: 'Se sienta', en: 'Sits down' },
  play: { name: 'play', es: 'Toca', en: 'Plays', uses: ['piano'] },
};
const SPANISH = /[áéíóúñ¿¡]|\b(el|la|los|las|un|una|se|y|de|con|que|anda|camina|baila|toca|como|al)\b/i;

export function gestureHandlers({ db, save, ts, speed = 1, previous = {} }) {
  db.gestures ??= Object.fromEntries(
    [
      ['g-mock-limp', 'Cojera', 'Anda cojeando y se para a mirar atrás', 'a person limps and stops to look back', 1, 5, 3],
      ['g-mock-wave', 'Saludo con el brazo en alto', 'Saluda con el brazo en alto', 'a person waves with one arm raised high', 3, 4, 2],
    ].map(([id, title, say, en, pic, seconds, days]) => {
      const at = new Date(Date.now() - days * 86_400_000).toISOString();
      return [id, { id, title, say, en, you: say, seed: SEEDS[0], seconds, picture: pic, created_at: at, updated_at: at }];
    }),
  );
  db.gestureEngine ??= process.env.MOCK_NO_GESTURE_ENGINE === '1' ? { installed: [], accepted: [] } : { installed: CATALOG.map((e) => e.id), accepted: Object.keys(LICENCES) };
  const engine = db.gestureEngine;
  const ready = () => CATALOG.every((e) => engine.installed.includes(e.id));
  const jobs = new Map();

  const view = (kept) => {
    const { picture: _picture, ...shown } = kept;
    return { ...shown, does: `mine:${kept.id}` };
  };
  const spentOf = (job) => job.stopped ?? ((Date.now() - job.started) / 1000) * speed;
  const madeAt = (n) => WAIT + UNDERSTAND + MAKE * n;
  const fails = (job) => /explota|crash/i.test(job.say);
  const endOf = (job) => (fails(job) ? madeAt(0) + 4 : madeAt(job.takes) + DRAW);
  /** Whether the movement of attempt `n` is made: from then on it can be kept. */
  const made = (job, n) => !fails(job) && spentOf(job) >= madeAt(n);

  const jobView = (job) => {
    const spent = spentOf(job);
    const spanish = SPANISH.test(job.say);
    const end = endOf(job);
    const state = job.stopped !== undefined ? 'cancelled' : spent >= end ? (fails(job) ? 'failed' : 'done') : spent < WAIT ? 'waiting' : spent < WAIT + UNDERSTAND ? 'understanding' : spent < madeAt(job.takes) ? 'making' : 'drawing';
    const working = !['done', 'failed', 'cancelled'].includes(state);
    const understood = spent >= WAIT + UNDERSTAND;
    const asWritten = process.env.MOCK_NO_ASSISTANT === '1';
    const you = job.understood || job.say;
    const things = Object.keys(NAMED).filter((word) => new RegExp(`\\b${word}`, 'i').test(job.say));
    const attempts = SEEDS.slice(0, job.takes).map((seed, i) => {
      const n = i + 1;
      const wrong = /flamenco/i.test(job.say) && n === 2;
      const step = !working && made(job, n) ? 'ready' : spent >= madeAt(n) + DRAW ? 'ready' : spent >= madeAt(n) ? 'drawing' : wrong && spent >= madeAt(n) - MAKE / 2 ? 'again' : 'making';
      return {
        n,
        seed,
        state: step,
        ...(step === 'ready' ? { preview: `/api/music-motion/gestures/jobs/${job.id}/attempts/${n}/preview` } : {}),
        ...(wrong && made(job, n) ? { wrong: spanish ? 'los pies resbalan' : 'the feet slide' } : {}),
      };
    });
    return {
      id: job.id,
      state,
      say: job.say,
      look: job.look,
      seconds: job.seconds,
      ...(understood ? { understood: { en: asWritten ? you : `a person does this: ${you}`, you } } : {}),
      ...(understood && asWritten ? { as_written: true } : {}),
      there: understood ? [...new Set(things.map((word) => NAMED[word]))].map((name) => ({ ...OF_THE_LOOK[name], preview: `/api/music-motion/looks/${job.look}/gestures/${name}/preview` })) : [],
      without: understood ? things : [],
      // what was not made is not there to show once the job ended
      attempts: working ? attempts : attempts.filter((a) => made(job, a.n)),
      notes: understood && asWritten ? ['the sentence goes to the model as written, which reads English: there is no assistant'] : [],
      ...(working ? { seconds_left: Math.max(1, Math.ceil((end - spent) / speed)) } : {}),
      ...(state === 'failed' ? { error: 'the engine ran out of memory on the graphics card' } : {}),
      started_at: new Date(job.started).toISOString(),
      ...(working ? {} : { finished_at: new Date().toISOString() }),
    };
  };
  const pictures = new Set();
  const drawn = async (key, n) => {
    if (!pictures.has(key)) await new Promise((done) => setTimeout(done, (FIRST_DRAWING * 1000) / speed));
    pictures.add(key);
    return video(n);
  };
  const job = (params) => jobs.get(params.id);
  const noJob = () => err(404, 'not_found', 'no such job');
  const noGesture = () => err(404, 'not_found', 'no such movement');
  const kept = (id) => (Object.hasOwn(db.gestures, id) ? db.gestures[id] : undefined);
  const titled = (body) => {
    const title = String(body?.title ?? '').trim();
    return title && title.length <= 100 ? title : null;
  };
  const badTitle = () => err(422, 'validation_failed', 'title: from 1 to 100 characters');

  const keep = (fields) => {
    const id = `g-${randomBytes(6).toString('hex')}`;
    const at = ts();
    db.gestures[id] = { id, ...fields, created_at: at, updated_at: at };
    save();
    return [201, view(db.gestures[id])];
  };

  /** What a file that is imported must be, field by field; the reason when it is not. */
  const refused = (file) => {
    const fields = ['kind', 'version', 'title', 'say', 'en', 'you', 'seed', 'seconds', 'from', 'joints', 'fps', 'motion'];
    if (!file || typeof file !== 'object' || file.raw !== undefined) return 'the file is not a movement';
    const extra = Object.keys(file).find((k) => !fields.includes(k));
    if (extra) return `the file has a field a movement does not have: ${extra}`;
    if (file.kind !== 'veritmo-movement' || file.version !== 1) return 'the file is not a movement of this version';
    if (file.joints !== JOINTS || file.fps !== FPS) return `a movement has ${JOINTS} joints at ${FPS} moments a second`;
    if (!titled(file)) return 'title: from 1 to 100 characters';
    const bytes = Buffer.from(String(file.motion ?? ''), 'base64');
    if (!bytes.length || bytes.length % (4 * (3 + JOINTS * 4))) return 'the size of the motion is not that of whole moments';
    for (let i = 0; i < bytes.length; i += 4) if (!Number.isFinite(bytes.readFloatLE(i))) return 'the motion has a value that is not a number';
    return null;
  };

  const own = {
    'GET /api/music-motion/gestures': () => [200, { gestures: Object.values(db.gestures).sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).map(view) }],
    'POST /api/music-motion/gestures': ({ body }) => {
      const say = String(body?.say ?? '').trim();
      const understood = String(body?.understood ?? '').trim();
      if (!say || say.length > 500 || understood.length > 500) return err(422, 'validation_failed', 'say what the figure does, in up to 500 characters');
      if (!LOOKS.includes(body?.look)) return err(422, 'validation_failed', `there is no look "${body?.look}": ${LOOKS.join(', ')}`);
      const takes = body.takes ?? 3;
      if (!Number.isInteger(takes) || takes < 1 || takes > 3) return err(422, 'validation_failed', 'from 1 to 3 attempts are made');
      if (!ready()) return err(503, 'unavailable', 'movements cannot be written here: missing the program kmd-generate (bash scripts/build-kimodo.sh), models/gestures/kimodo-soma-rp-v1.1-f32.gguf (Settings, once its licence is accepted)');
      const working = [...jobs.values()].find((j) => !['done', 'failed', 'cancelled'].includes(jobView(j).state));
      if (working) return err(409, 'conflict', `another movement is being made: wait for it or stop it (job ${working.id})`);
      const id = `gj-${randomBytes(6).toString('hex')}`;
      jobs.set(id, { id, say, understood, look: body.look, takes, seconds: Math.max(2, Math.min(10, Number(body.seconds) || 5)), started: Date.now() });
      return [202, jobView(jobs.get(id))];
    },
    'GET /api/music-motion/gestures/jobs/{id}': ({ params }) => (job(params) ? [200, jobView(job(params))] : noJob()),
    'DELETE /api/music-motion/gestures/jobs/{id}': ({ params }) => {
      const found = job(params);
      if (!found) return noJob();
      if (['done', 'failed', 'cancelled'].includes(jobView(found).state)) {
        jobs.delete(found.id);
        return [204];
      }
      found.stopped = spentOf(found);
      return [200, jobView(found)];
    },
    'GET /api/music-motion/gestures/jobs/{id}/attempts/{n}/preview': ({ params }) => {
      const found = job(params);
      return found && made(found, Number(params.n)) ? video(Number(params.n)) : noJob();
    },
    'POST /api/music-motion/gestures/jobs/{id}/attempts/{n}/keep': ({ params, body }) => {
      const found = job(params);
      const n = Number(params.n);
      if (!found || !(n >= 1 && n <= found.takes) || !made(found, n)) return err(404, 'not_found', 'no such attempt');
      const title = titled(body);
      if (!title) return badTitle();
      const you = found.understood || found.say;
      return keep({ title, say: found.say, en: `a person does this: ${you}`, you, seed: SEEDS[n - 1], seconds: found.seconds, picture: n });
    },
    'GET /api/music-motion/gestures/kept/{id}': ({ params }) => (kept(params.id) ? [200, view(kept(params.id))] : noGesture()),
    'PATCH /api/music-motion/gestures/kept/{id}': ({ params, body }) => {
      const found = kept(params.id);
      if (!found) return noGesture();
      const title = titled(body);
      if (!title) return badTitle();
      Object.assign(found, { title, updated_at: ts() });
      save();
      return [200, view(found)];
    },
    'DELETE /api/music-motion/gestures/kept/{id}': ({ params }) => {
      if (!kept(params.id)) return noGesture();
      delete db.gestures[params.id];
      save();
      return [204];
    },
    'GET /api/music-motion/gestures/kept/{id}/export': ({ params }) => {
      const found = kept(params.id);
      if (!found) return noGesture();
      const { title, say, en, you, seed, seconds } = found;
      const file = { kind: 'veritmo-movement', version: 1, title, say, en, you, seed, seconds, from: found.from ?? '', joints: JOINTS, fps: FPS, motion: stillMotion(seconds) };
      return [200, file, 'application/json', { 'Content-Disposition': `attachment; filename="${found.id}.gesture.json"` }];
    },
    'POST /api/music-motion/gestures/import': ({ body }) => {
      const why = refused(body);
      if (why) return err(422, 'validation_failed', why);
      const { title, say, en, you, seed, seconds, from } = body;
      return keep({ title: titled({ title }), say, en, you, seed, seconds, from: from || 'a file', picture: 1 });
    },
    'GET /api/music-motion/gestures/kept/{id}/preview': ({ params, query }) => {
      const look = query.get('look') || 'miniature';
      if (!LOOKS.includes(look)) return err(400, 'invalid_request', `there is no look "${look}": ${LOOKS.join(', ')}`);
      return kept(params.id) ? drawn(`kept-${params.id}-${look}`, kept(params.id).picture) : noGesture();
    },
    'GET /api/music-motion/looks/{name}/gestures/{gesture}/preview': ({ params }) =>
      LOOKS.includes(params.name) ? drawn(`house-${params.gesture}-${params.name}`, 1 + ([...params.gesture].length % 3)) : noGesture(),
  };

  const pass = (key, ctx) => previous[key]?.(ctx) ?? err(404, 'not_found', 'not found');
  const entries = () => CATALOG.map((e) => ({ ...e, installed: engine.installed.includes(e.id), licence: { ...LICENCES[e.licence_id], accepted: engine.accepted.includes(e.licence_id) } }));
  /** The files of the two models that are installed, as the environment and the assets list them. */
  const files = () => CATALOG.filter((e) => engine.installed.includes(e.id)).flatMap((e) => e.files.map((f, i) => ({ name: f.name, size: i ? 7_295_054 : e.size_bytes })));

  const around = {
    'GET /api/music-motion/catalog': (ctx) => {
      const [status, body] = pass('GET /api/music-motion/catalog', ctx);
      return [status, { ...body, features: [...(body.features ?? []), 'written-gestures'] }];
    },
    'GET /api/environment': (ctx) => {
      const [status, body] = pass('GET /api/environment', ctx);
      const program = ready() ? { name: 'kmd-generate', required: false, present: true, path: '/srv/veritmo/bin/kmd-generate' } : { name: 'kmd-generate', required: false, present: false, fix: 'bash scripts/build-kimodo.sh' };
      return [status, { ...body, gestures: files(), binaries: [...body.binaries, program] }];
    },
    'GET /api/assets': (ctx) => {
      const [status, body] = pass('GET /api/assets', ctx);
      return [status, { ...body, kinds: [...body.kinds, { kind: 'gesture', dir: 'models/gestures', extensions: ['.gguf'], assets: files() }] }];
    },
    'GET /api/assets/catalog': (ctx) => {
      const [status, body] = pass('GET /api/assets/catalog', ctx);
      return [status, { ...body, entries: [...body.entries, ...entries().map((e) => ({ ...e, fit: fitOf(e, { licenceAccepted: !e.installed || e.licence?.accepted !== false }) }))] }];
    },
    'DELETE /api/assets/{kind}/{name}': (ctx) => {
      if (ctx.params.kind !== 'gesture') return pass('DELETE /api/assets/{kind}/{name}', ctx);
      const found = CATALOG.find((e) => engine.installed.includes(e.id) && e.files.some((f) => f.name === ctx.params.name));
      if (!found) return err(404, 'not_found', 'no such file');
      engine.installed = engine.installed.filter((id) => id !== found.id);
      save();
      return [204, null];
    },
    'POST /api/downloads': (ctx) => {
      const found = CATALOG.find((e) => e.id === ctx.body?.id);
      if (!found) return pass('POST /api/downloads', ctx);
      const licence = LICENCES[found.licence_id];
      if (!engine.accepted.includes(licence.id) && ctx.body.accept_licence !== licence.id) {
        return err(400, 'invalid_request', `the licence "${licence.id}" (${licence.name}, version ${licence.version}, ${licence.url}) has to be accepted before the download. Send accept_licence "${licence.id}" after the person agreed.`, 'licence_acceptance_required');
      }
      if (!engine.accepted.includes(licence.id)) engine.accepted.push(licence.id);
      if (!engine.installed.includes(found.id)) engine.installed.push(found.id);
      const at = ts();
      const download = { id: `dl-${db.downloads.length + 1}`, state: 'succeeded', kind: 'gesture', name: found.name, files: found.files.map((f) => f.name), source: `catalog:${found.id}`, bytes: found.size_bytes, total: found.size_bytes, created_at: at, finished_at: at };
      db.downloads.unshift(download);
      save();
      return [202, { download }];
    },
  };

  // an older server has none of it: the calls of the section are not there and the rest answers as before
  return off() ? {} : { ...own, ...around };
}
