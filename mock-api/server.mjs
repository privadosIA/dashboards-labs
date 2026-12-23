#!/usr/bin/env node
// Standalone mock of the `veritmo serve` HTTP API, so the dashboard can be
// developed without the Go server, GPUs or models.
//
//   node server.mjs [--spec openapi.yaml|URL] [--port 4667] [--latency 0] [--token T] [--persist file.json] [--speed 1]
//
// - Routes come from the OpenAPI contract of the server (--spec: a file, or the URL of a running server's
//   /api/openapi.json; by default contract/openapi.yaml of this repository).
// - Projects, their YAML, runs (with live SSE progress), settings, providers and
//   downloads are stateful in memory: POST/PUT/DELETE change what the next GET returns.
// - Every other endpoint answers with an example generated from its response schema,
//   so any screen renders; writes on those are accepted and echoed.
// - Pictures, videos and songs of a project (`.../artifacts/...`) are answered with small placeholder files.
// - Nothing here touches GPUs or models, and it needs no other part of the repository except the contract.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { randomUUID, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import * as yaml from 'js-yaml';
import * as fx from './fixtures.mjs';
import { generationHandlers } from './generation.mjs';
import { videoEditHandlers } from './video-edit.mjs';
import { clientsHandlers } from './clients.mjs';
import { installHandlers } from './install.mjs';
import { configProblems, videoclipHandlers } from './videoclip.mjs';
import { motionPageHandlers } from './motion-pages.mjs';
import { ageModelHandlers } from './age-models.mjs';
import { shotPromptHandlers } from './shot-prompt.mjs';
import { namedPictures, picturesProblem, storePictures } from './import-pictures.mjs';
import { blenderDescriptionHandlers, descriptionProblems, filesOf, isSceneName } from './blender-descriptions.mjs';
import { datasetAssistHandlers } from './dataset-assist.mjs';
import { musicMotionHandlers, PARTS, SAMPLE_VIDEO_FILE, isSampleVideo, seedSample } from './music-motion.mjs';
import { motionChoice, motionConfigProblem } from './motion-scenes.mjs';
import { pager, isPaged, clientFilter } from './listing.mjs';
import { databaseHandlers } from './database.mjs';
import { ownManifest, ownSongHandlers } from './own-song.mjs';
import { ownVideoHandlers } from './own-video.mjs';
import { storyHandlers } from './story.mjs';
import * as chatbox from './chatbox.mjs';
import { transcribeHandlers } from './transcribe.mjs';
import { usageHandlers } from './usage.mjs';
import { KEYS, checkImportHosts, checkImportSearch, importInstall, isPublicEdition } from './import-install.mjs';
import { dataHandlers } from './data.mjs';
import { catalogHandlers } from './catalog.mjs';
import { ideogramHandlers, withIdeogram } from './ideogram.mjs';
import { licenceHandlers, withLicences } from './licences.mjs';
import { advanceDownloads, machineReport, musicEngineHandlers, musicRunProblem, withCustomAssets, withMusicEngines, withMusicEnvironment } from './music-engines.mjs';
import { MAX_FILE_BYTES, checkMetadata, checkStrip, metadataBlock, recipeHandlers, withRecipe } from './recipe.mjs';
import { musicBackendHandlers } from './music-backend.mjs';
import { modelsProblem, simulateModels, manifestOf, outFiles } from './models3d-project.mjs';
import { makeGlb, models3dHandlers } from './models3d.mjs';
import { readModelsDataset } from './models3d-dataset.mjs';
import { seedBulk } from './bulk.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : def;
};
const PORT = Number(arg('port', process.env.MOCK_PORT ?? 4667));
const HOST = arg('host', '127.0.0.1');
const LATENCY = Number(arg('latency', 0));
const TOKEN = arg('token', process.env.VERITMO_TOKEN || process.env.ORCHESTRATOR_TOKEN || '');
const PERSIST = arg('persist', '');
const SPEED = Number(arg('speed', 1)); // >1 = faster simulated runs

const SPEC = arg('spec', resolve(here, '../contract/openapi.yaml'));
const specText = /^https?:\/\//.test(SPEC) ? await (await fetch(SPEC)).text() : readFileSync(SPEC, 'utf8');
// JSON is YAML too, so the same loader reads the openapi.yaml and a server's /api/openapi.json.
export const spec = yaml.load(specText);

// ---------------------------------------------------------------- state
const db = {
  projects: { demo: fx.SEED_VIDEO, 'demo-musica': fx.SEED_MUSIC, 'demo-modelos': fx.SEED_MODELS },
  runs: [],
  downloads: [],
  settings: {},
  providers: [],
  generations: {}, // the video generations and the image edits of the generation API, apart from the projects
  edits: {},
  pieces: {}, // the music motion pieces, apart from the projects
  references: {}, // the music motion references and the styles made from them
  presets: {},
  drafts: {}, // the part drafts, and the parts approved from them (they join the catalog)
  parts: {},
  partTexts: {}, // the text of the approved or replaced parts, by name
};
if (PERSIST && existsSync(PERSIST)) Object.assign(db, JSON.parse(readFileSync(PERSIST, 'utf8')));
db.generations ??= {};
db.edits ??= {};
db.pieces ??= {};
db.references ??= {};
db.presets ??= {};
db.drafts ??= {};
db.parts ??= {};
db.partTexts ??= {};
if (process.env.MOCK_SAMPLE !== 'off') seedSample(db, fx.LIBRARY_SONGS); // MOCK_SAMPLE=off starts without the animation sample
// MOCK_BULK=<n> adds n generated projects, songs and part drafts (a seeded generator: the same data every time).
if (process.env.MOCK_BULK) {
  const n = Number(process.env.MOCK_BULK);
  if (Number.isInteger(n) && n >= 1) seedBulk(db, n);
  else console.warn(`MOCK_BULK=${process.env.MOCK_BULK}: ignored, it must be a whole number of 1 or more`);
}
// MOCK_CLIENT_LABELS=1 labels the seed projects with different clients and gives one label the colour its owner chose, so the chips of a dashboard have something to show.
if (process.env.MOCK_CLIENT_LABELS === '1') {
  for (const [id, client] of Object.entries({ demo: 'dashboard-full', 'demo-musica': 'other-app', 'demo-modelos': 'claude-test' })) {
    if (db.projects[id] && !/^client:/m.test(db.projects[id])) db.projects[id] = db.projects[id].replace(/^(.*\n)/, `$1client: ${client}\n`);
  }
  db.clientColors = { 'claude-test': '#d9822b', ...db.clientColors };
}
const save = () => PERSIST && writeFileSync(PERSIST, JSON.stringify(db, null, 2));
const ageModels = ageModelHandlers({ db, save });

const parse = (text) => {
  try {
    return { value: yaml.load(text) ?? {}, error: '' };
  } catch (e) {
    return { value: null, error: String(e.message ?? e) };
  }
};
// An address as the server keeps it: with a scheme and the default port of the service.
const address = (text, port) => {
  const withScheme = /^https?:\/\//.test(text) ? text : `http://${text}`;
  return /:\d+$/.test(withScheme.replace(/^https?:\/\//, '')) ? withScheme : `${withScheme}:${port}`;
};
const isRemote = (addr) => !/^https?:\/\/(localhost|127\.[\d.]+|\[?::1\]?)(:|$)/.test(addr);

// GET /api/settings: the sample blocks with what has been saved laid over them (the shape the contract describes).
function settingsBody() {
  const saved = db.settings;
  const body = fx.settings();
  if (saved.ollama_host) {
    const host = address(saved.ollama_host, 11434);
    body.ollama = { host, source: 'setting', remote: isRemote(host), saved: host };
  }
  if (saved.browser) body.browser.saved = saved.browser;
  if (saved.motion_model) body.motion_model.saved = saved.motion_model;
  if (saved.shot_prompt_model) body.shot_prompt_model.saved = saved.shot_prompt_model;
  body.age_check_model = ageModels.block();
  if (typeof saved.music_motion?.review_drafts === 'boolean') body.music_motion = { review_drafts: saved.music_motion.review_drafts };
  // how TripoSR runs (the .NET service by default, or the Docker container): only a server with a 3D service has the block
  if (process.env.MOCK_MODEL3D === 'none') delete body.model3d;
  else body.model3d = models3d.settingsBlock();
  for (const [block, port] of [['heartmula', 8787], ['diffrhythm2', 8788]]) {
    const host = saved[`${block}_host`] ? address(saved[`${block}_host`], port) : '';
    const remote = host ? isRemote(host) : false;
    body[block] = { saved: host, token_set: !!saved[`${block}_token`], remote, consented: host ? !remote || saved[`${block}_accept`] === true : false, source: host ? 'setting' : 'default', ...musicBackend.settingsBlock(block) };
  }
  body.metadata = metadataBlock(saved.metadata);
  body.import_hosts = saved.import_hosts ?? [];
  body.import_search = saved.import_search ?? true;
  return body;
}
const modeOf = (cfg) => cfg?.output?.mode ?? 'video';
// Who made a project: the `client:` of its scenes.yaml, `embedded` when it has none (the managed ones come from the generation API records).
const CLIENT_RE = /^[a-z0-9-]{1,32}$/;
const clientOf = (id) => {
  const c = parse(db.projects[id]).value?.client;
  return typeof c === 'string' && CLIENT_RE.test(c) ? c : 'embedded';
};
// ?managed=include|all and ?client=a,b as the server reads them: anything else is a 400 (null when fine, else the answer).
// The YAML with its top-level `client:` set to `client` (replacing the one it has, or added at the top).
const withClient = (yaml, client) => (/^client:.*$/m.test(yaml) ? yaml.replace(/^client:.*$/m, `client: ${client}`) : `client: ${client}\n${yaml}`);
const KINDS = ['story', 'videoclip', 'generation', 'image_edit', 'video_edit', 'model_generation'];
// The kind of an ordinary project, derived as in the server (nothing to set or clean): `story` when it has the story of a film, else `videoclip` when it was made from a song, none otherwise.
const kindOf = (id) => (db.story?.[id] !== undefined ? 'story' : videoclip.songOfProject(id) ? 'videoclip' : undefined);
// ?kind=a,b as a set (null when absent); anything outside KINDS is refused by listQuery.
const kindsOf = (query) => (query.get('kind') === null ? null : new Set(query.get('kind').split(',')));
const listQuery = (query) => {
  const k = query.get('kind');
  if (k !== null && !k.split(',').every((n) => KINDS.includes(n))) return err(400, 'invalid_request', `kind: "${k}" is not a list of kinds: ${KINDS.join(', ')}`);
  const m = query.get('managed');
  if (m !== null && m !== 'include' && m !== 'all') return err(400, 'invalid_request', `managed: "${m}" is not a value: include or all`);
  const c = query.get('client');
  if (c !== null && !c.split(',').every((n) => CLIENT_RE.test(n))) return err(400, 'invalid_request', 'client: a list of client names (or embedded, unknown) separated by commas');
  return null;
};
const wanted = (query) => {
  const c = query.get('client');
  const set = c === null ? null : new Set(c.split(','));
  const kinds = kindsOf(query);
  // an ordinary project has the kind `story`, `videoclip` or none: with ?kind= only a project of a listed kind stays
  return (id) => (!set || set.has(clientOf(id))) && (!kinds || kinds.has(kindOf(id)));
};
// The summary of a project as the server builds it: id, name, mode and scene_count are always there (an unreadable project
// has the last three empty or 0), track_count only when the project has tracks.
const summary = (id) => {
  const { value, error } = parse(db.projects[id]);
  if (!value) return { id, name: '', mode: '', scene_count: 0, client: 'embedded', invalid: true, error };
  const s = { id, name: value.project ?? value.name ?? id, mode: modeOf(value), scene_count: (value.scenes ?? []).length, client: clientOf(id) };
  const tracks = (value.tracks ?? []).length;
  if (tracks) s.track_count = tracks;
  if (typeof value.adult === 'boolean') s.adult = value.adult;
  if (kindOf(id)) s.kind = kindOf(id);
  const song = videoclip.songOfProject(id);
  if (song) s.song = song;
  const cache = videoclip.cacheOf(id);
  if (cache !== undefined) s.cache_bytes = cache;
  return s;
};

// The generation API projects (`api-gen-`, `api-edit-`, `api-vid-`) that `?managed=include` adds to the listing: ordinary rows with
// their `client` (`unknown` when the request named none) and their `kind`; `?client=` keeps only those clients.
const managedProjects = (query) => {
  const kinds = kindsOf(query);
  // a managed kind in ?kind= lists the managed projects of that kind without `managed=include`
  if (!['include', 'all'].includes(query.get('managed')) && ![...(kinds ?? [])].some((k) => k !== 'story' && k !== 'videoclip')) return [];
  const c = query.get('client');
  const set = c === null ? null : new Set(c.split(','));
  const rows = [
    ...Object.values(db.generations).map((r) => ({ r, mode: 'video', kind: 'generation' })),
    ...Object.values(db.edits).map((r) => ({ r, mode: 'images', kind: 'image_edit' })),
    ...Object.values(db.videoEdits ?? {}).map((r) => ({ r, mode: 'video', kind: 'video_edit' })),
  ];
  const listed = rows
    .map(({ r, mode, kind }) => ({ id: r.id, name: r.id, mode, scene_count: 1, client: r.request?.client ?? r.client ?? 'unknown', kind }))
    .filter((p) => (!set || set.has(p.client)) && (!kinds || kinds.has(p.kind)));
  // the animations of the music mode are not a kind of the filter: with ?kind= they are not listed
  return [...listed, ...(kinds ? [] : animationRows(query, (p) => !set || set.has(p.client)))];
};
// The animations of the music mode (`api-mm-` pieces): rows only with `managed=all`; `include` never lists one. The real server names the row by its id and gives it the mode `video`.
// The row of an animation, as `GET /api/projects` and `GET /api/projects/{id}` give it (the server keeps a project for each: the routes of a project answer for it too).
const pieceRow = (r) => ({ id: r.id, name: r.projectName ?? r.id, mode: 'video', scene_count: (r.script?.pieces ?? []).length, client: r.client ?? 'embedded', ...(typeof r.adult === 'boolean' ? { adult: r.adult } : {}), kind: 'music_motion' });
const animationRows = (query, keep = () => true) =>
  query.get('managed') !== 'all' ? [] : Object.values(db.pieces ?? {}).map(pieceRow).filter(keep);
const listedProjects = (query) => [...Object.keys(db.projects).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).filter(wanted(query)).map(summary), ...managedProjects(query).sort((a, b) => (a.id < b.id ? -1 : 1))];

// ---------------------------------------------------------------- runs + SSE
const listeners = new Map(); // runId -> Set<res>
const timers = new Map(); // runId -> timeout handles
const ts = () => new Date().toISOString();
const sse = (res, event, data) => res.write(`${event ? `event: ${event}\n` : ''}data: ${JSON.stringify(data)}\n\n`);
const emit = (run, ev) => {
  run.events.push(ev);
  for (const res of listeners.get(run.id) ?? []) sse(res, null, ev);
};
const setState = (run, state, extra = {}) => {
  run.state = state;
  if (state !== 'queued' && state !== 'running') run.finished_at = ts();
  Object.assign(run, extra);
  for (const res of listeners.get(run.id) ?? []) {
    sse(res, 'run-state', { id: run.id, state, ...extra });
    if (state !== 'queued' && state !== 'running') {
      res.write('event: stream-end\ndata: {}\n\n');
      res.end();
    }
  }
  save();
};
const publicRun = ({ events, ...r }) => r;

function simulate(run) {
  const cfg = parse(db.projects[run.project]).value ?? {};
  if (modeOf(cfg) === 'models3d') {
    return simulateModels(run, cfg, { db, ts, emit, setState, timers, step: 600 / SPEED, engineProblem: (name) => models3d.engineProblem(name), addGenerated: (info) => models3d.addGenerated(info), dropGenerated: (project, entry) => models3d.dropGenerated(project, entry) });
  }
  const music = modeOf(cfg) === 'music';
  const items = (music ? cfg.tracks : cfg.scenes) ?? [];
  const phases = music ? ['compose', 'synth', 'export'] : ['tts', 'render', 'clip'];
  const step = 600 / SPEED;
  let t = 0;
  const at = (ms, fn) => {
    const h = setTimeout(fn, (t += ms));
    timers.get(run.id).push(h);
  };
  timers.set(run.id, []);
  at(step, () => {
    setState(run, 'running');
    run.started_at = ts();
    emit(run, { timestamp: ts(), type: 'pipeline_start' });
  });
  for (const it of items.filter((i) => !run.only || i.id === run.only)) {
    for (const phase of phases) {
      at(step, () => emit(run, { timestamp: ts(), type: 'phase_start', scene_id: it.id, phase }));
      at(step * 2, () =>
        emit(run, {
          timestamp: ts(),
          type: 'phase_end',
          scene_id: it.id,
          phase,
          duration_ms: Math.round(step * 2),
          artifact: `tmp/${phase}_${it.id}.bin`,
        }),
      );
    }
  }
  const out = `out/${run.project}.${music ? 'mp3' : 'mp4'}`;
  at(step, () => {
    emit(run, { timestamp: ts(), type: 'pipeline_end', duration_ms: Math.round(t), artifact: out });
    setState(run, 'succeeded', { artifact: out });
  });
}

// ---------------------------------------------------------------- explicit handlers
const err = (status, code, message) => [status, { error: { code, message } }];
const GPU_PLANS = ['auto', 'scene', 'phase', 'single'];
const noProject = (id) => err(404, 'not_found', `project "${id}" not found`);
/** The `descriptions` of an import as the contract takes them: plain `.scene.json` names, at most 20 files and 1 MB in all (`400` otherwise). */
const badDescriptions = (descriptions) => {
  if (descriptions === undefined) return null;
  if (!descriptions || typeof descriptions !== 'object' || Array.isArray(descriptions)) return err(400, 'invalid_request', 'descriptions: an object of files by name');
  const names = Object.keys(descriptions);
  if (names.length > 20) return err(400, 'invalid_request', 'descriptions: at most 20 files');
  const wrong = names.find((n) => !isSceneName(n));
  if (wrong) return err(400, 'invalid_request', `descriptions: "${wrong}" is not a plain .scene.json name`);
  if (Buffer.byteLength(JSON.stringify(descriptions)) > 1024 * 1024) return err(400, 'invalid_request', 'descriptions: at most 1 MB in all');
  return null;
};

/** What makes a confirm with 3D scenes `422` (and creates nothing): a description that does not pass, one no scene names, or a scene naming a file that is neither given nor already stored. */
const unsatisfiedScenes = (text, given) => {
  let named = [];
  try {
    const doc = yaml.load(text);
    named = [...(Array.isArray(doc?.scenes) ? doc.scenes : []), ...(Array.isArray(doc?.graphics) ? doc.graphics : [])].map((s) => s?.blender?.build).filter((n) => typeof n === 'string');
  } catch {
    return null;
  }
  for (const [name, d] of Object.entries(given)) {
    const problems = descriptionProblems(d, 5);
    if (problems.length) return err(422, 'validation_failed', `description ${name} does not pass: ${problems.join('; ')}`);
    if (!named.includes(name)) return err(422, 'validation_failed', `description ${name} is not named by any scene`);
  }
  const missing = named.find((n) => !given[n]);
  return missing ? err(422, 'validation_failed', `a scene names ${missing}, which is not in descriptions`) : null;
};

const RUN_MODES = ['video', 'images', 'music', 'models3d', 'animation'];
/** The modes a request asks for (`mode=video,models3d`), or a 400 that lists them. */
const modesOf = (raw) => {
  if (raw === null || raw === undefined || raw === '') return null;
  const asked = raw.split(',').map((m) => m.trim());
  const bad = asked.find((m) => !RUN_MODES.includes(m));
  return bad === undefined ? new Set(asked) : { problem: err(400, 'invalid_request', `mode: "${bad}" is not a mode: ${RUN_MODES.slice(0, -1).join(', ')} or ${RUN_MODES.at(-1)}`) };
};
/** The mode of a run: its own, or its project's; the runs of a music-motion piece are the animations. */
const runModeOf = (r) => (r.project.startsWith('api-mm-') ? 'animation' : r.mode || modeOf(parse(db.projects[r.project] ?? '').value));

const badId = (id) => typeof id !== 'string' || !/^[\w][\w.-]*$/.test(id);

const hasActiveRun = (id) => db.runs.some((r) => r.project === id && ['queued', 'running'].includes(r.state));
// What the database keeps: versions of a definition, the song library with its stars and the playlists.
const musicBackend = musicBackendHandlers({ db, save, ts, speed: SPEED });
const database = databaseHandlers({ db, save, ts, parse, summary, clientOf, listQuery, wanted, hasActiveRun, pieceRow });
const { recordVersion } = database;
// The videoclip of a chopped song: the chop, the director, the cast, the project made from it and its cache.
const videoclip = videoclipHandlers({ db, save, ts });
// The library of 3D models and the models of a project's sources (the piece's own are in music-motion.mjs).
const importPlans = importInstall({ db, save, ts });
const models3d = models3dHandlers({ db, save, speed: SPEED, fallback: (method, path) => generic(method, path), hasActiveRun });

const licencesMade = licenceHandlers({ db, save, ts, next: ideogramHandlers({ db, save, ts }).handlers['POST /api/downloads'] });
const ownSongHandlersMade = ownSongHandlers({ db, save, ts, parse, modeOf, hasActiveRun, previous: models3d.handlers, launch: (id, only) => handlers['POST /api/projects/{id}/runs']({ params: { id }, body: { only } }) });
const ownSongsAndVideos = { ...ownSongHandlersMade, ...ownVideoHandlers({ db, save, ts, parse, modeOf, previous: { ...models3d.handlers, ...ownSongHandlersMade } }) };
const handlers = {
  'GET /api/health': () => [200, { status: 'ok' }],
  'GET /api/openapi.json': () => [200, spec],
  'POST /api/auth/ticket': () => [200, { ticket: randomBytes(12).toString('hex'), expiresAt: new Date(Date.now() + 6e5).toISOString() }],

  'GET /api/projects': ({ query, page }) => listQuery(query) ?? page(listedProjects(query), { search: ['id', 'name'], by: { updated_at: (p) => db.updated?.[p.id] ?? '' } }),
  'POST /api/projects': ({ body }) => {
    if (badId(body?.id)) return err(400, 'invalid_request', 'invalid project id');
    if (db.projects[body.id]) return err(409, 'conflict', `project "${body.id}" already exists`);
    if (body.client !== undefined && !(typeof body.client === 'string' && CLIENT_RE.test(body.client))) return err(422, 'unprocessable', 'client: not a valid client name');
    db.updated[body.id] = ts();
    db.projects[body.id] = `project: ${body.id}\n${body.client ? `client: ${body.client}\n` : ''}output:\n  mode: video\n  file: out/${body.id}.mp4\nscenes:\n  - id: scene1\n    prompt: Escena de ejemplo\n    tts_text: Hola.\n`;
    save();
    return [201, { id: body.id }];
  },
  'DELETE /api/projects/{id}': ({ params }) => {
    const managed = { 'api-gen-': 'generations', 'api-edit-': 'image-edits', 'api-vid-': 'video-edits' };
    const prefix = Object.keys(managed).find((p) => params.id.startsWith(p));
    if (prefix) return err(400, 'invalid_request', `a managed project is not deleted here: DELETE /api/${managed[prefix]}/${params.id}`);
    if (!db.projects[params.id]) return noProject(params.id);
    if (hasActiveRun(params.id)) return err(409, 'conflict', 'project has an active run');
    delete db.projects[params.id];
    delete db.story?.[params.id]; // the story lives in the project's folder
    videoclip.forget(params.id); // so does what says it was made from a song
    save();
    return [204];
  },
  'POST /api/projects/{id}/duplicate': ({ params, body }) => {
    // an animation has a project too: its copy is an ordinary video project with one scene for each piece of the script
    const piece = db.pieces?.[params.id];
    if (piece && !badId(body?.new_id) && !db.projects[body.new_id]) {
      const scenes = (piece.script?.pieces ?? []).map((q, i) => `  - id: scene${i + 1}\n    prompt: ${q.part ?? 'piece'}\n`).join('') || '  - id: scene1\n    prompt: piece\n';
      db.projects[body.new_id] = `project: ${params.id}\n${piece.client ? `client: ${piece.client}\n` : ''}output:\n  mode: video\n  file: out/${body.new_id}.mp4\nscenes:\n${scenes}`;
      db.updated[body.new_id] = ts();
      save();
      return [201, { id: body.new_id }];
    }
    if (!db.projects[params.id]) return noProject(params.id);
    if (badId(body?.new_id)) return err(400, 'invalid_request', 'invalid new_id');
    if (db.projects[body.new_id]) return err(409, 'conflict', `project "${body.new_id}" already exists`);
    db.projects[body.new_id] = db.projects[params.id];
    db.updated[body.new_id] = ts();
    save();
    return [201, { id: body.new_id }];
  },
  'GET /api/projects/{id}/config': ({ params }) => {
    const text = db.projects[params.id];
    if (text === undefined) return noProject(params.id);
    const { value, error } = parse(text);
    // The real server answers its normalized struct: `defaults` is always an object, and so are the lists.
    if (value) {
      value.defaults ??= {};
      if (modeOf(value) === 'music') value.tracks ??= [];
      else if (modeOf(value) === 'models3d') value.models ??= [];
      else value.scenes ??= [];
    }
    return [200, value ? { yaml: text, parsed: value, valid: true } : { yaml: text, valid: false, error }];
  },
  'PUT /api/projects/{id}/config': ({ params, body }) => {
    if (!db.projects[params.id]) return noProject(params.id);
    if (typeof body?.yaml !== 'string') return err(400, 'invalid_request', 'yaml is required');
    const { value, error } = parse(body.yaml);
    if (!value || typeof value !== 'object') return err(422, 'validation_failed', `config: ${error || 'not a mapping'}`);
    const motion = motionConfigProblem(value, [...PARTS, ...Object.values(db.parts)]);
    if (motion) return err(422, 'validation_failed', `config: ${motion}`);
    const models = modelsProblem(value);
    if (models) return err(422, 'validation_failed', `config: ${models}`);
    const chained = configProblems(value.scenes);
    if (chained) return err(422, 'validation_failed', chained);
    recordVersion(params.id, db.projects[params.id], body.yaml, 'save');
    db.projects[params.id] = body.yaml;
    save();
    return [200, { saved: true, warnings: [], removed_clips: [] }];
  },

  // Where a run would put its work among the cards, without starting it: one card is `single`, several share the work as `phase` (the fastest animates) unless the choice says otherwise.
  'GET /api/projects/{id}/gpu-plan': ({ params, query }) => {
    if (!db.projects[params.id]) return noProject(params.id);
    const asked = query.get('gpu_plan') ?? '';
    if (asked && !GPU_PLANS.includes(asked)) return err(422, 'validation_failed', `gpu_plan "${asked}" is not auto, scene, phase or single`);
    const cards = fx.environment().gpus;
    const fastest = [...cards].sort((a, b) => (a.speed_factor ?? 1) - (b.speed_factor ?? 1));
    const mode = cards.length < 2 || asked === 'single' ? 'single' : asked === 'scene' ? 'scene' : 'phase';
    const used = mode === 'single' ? [fastest[0]] : fastest;
    const reason =
      mode === 'single'
        ? cards.length < 2 ? 'The machine has one card: it does everything.' : 'One card only, as asked: the fastest one.'
        : mode === 'scene'
          ? 'Whole scenes on each card, as asked.'
          : `The RAM lets one video run at a time: card ${fastest[0].index} animates and the other draws the pictures.`;
    return [
      200,
      {
        gpu: used.map((c) => c.index).join(','),
        gpu_plan: asked || 'auto',
        plan: {
          mode,
          cards: used.map((c) => String(c.index)),
          animate: mode === 'phase' ? [String(fastest[0].index)] : [],
          reason,
          warnings: mode === 'scene' && cards.length > 1 ? ['Two videos at once may not fit the RAM: the second card can wait for the first.'] : [],
        },
        cards: cards.map((c) => ({ index: c.index, total_vram_mb: c.total_vram_mb, free_vram_mb: c.free_vram_mb, speed_factor: c.speed_factor, busy: false })),
      },
    ];
  },

  'POST /api/projects/{id}/runs': ({ params, body }) => {
    if (!db.projects[params.id]) return noProject(params.id);
    if (body?.gpu_plan && !GPU_PLANS.includes(body.gpu_plan)) return err(422, 'validation_failed', `gpu_plan "${body.gpu_plan}" is not auto, scene, phase or single`);
    const { error, value: launched } = parse(db.projects[params.id]);
    if (error) return err(422, 'validation_failed', error);
    const modelsIssue = modelsProblem(launched);
    if (modelsIssue) return err(422, 'validation_failed', `config: ${modelsIssue}`);
    const chainIssue = configProblems(launched.scenes);
    if (chainIssue) return err(422, 'validation_failed', chainIssue);
    const musicIssue = musicRunProblem(db, launched);
    if (musicIssue) return err(422, 'validation_failed', `config: ${musicIssue}`);
    const busy = db.runs.filter((r) => ['queued', 'running'].includes(r.state));
    const run = {
      id: randomUUID().slice(0, 8),
      project: params.id,
      state: 'queued',
      gpu: body?.gpu ?? '0',
      keep_tmp: !!body?.keep_tmp,
      force: !!body?.force,
      only: body?.only || undefined,
      vram_warn_mb: body?.vram_warn_mb ?? 2048,
      mode: body?.mode ?? modeOf(parse(db.projects[params.id]).value),
      created_at: ts(),
      result_available: true,
      // the planner chose the low-memory mode for a big model: in the mock, a project whose id says `lowmem`
      memory: /lowmem/i.test(params.id) ? 'low' : 'normal',
      events: [],
    };
    db.runs.unshift(run);
    // one run at a time, like a single GPU: queued runs start when the previous one ends
    if (busy.length === 0) simulate(run);
    else run.waiting = true;
    save();
    return [202, { run: publicRun(run), queue_position: busy.length, warnings: [] }];
  },
  'GET /api/runs': ({ query, page }) => {
    let list = db.runs;
    const modes = modesOf(query.get('mode'));
    if (modes?.problem) return modes.problem;
    if (modes) list = list.filter((r) => modes.has(runModeOf(r)));
    if (query.get('project')) list = list.filter((r) => r.project === query.get('project'));
    const clients = clientFilter(query);
    if (clients.error) return clients.error;
    // the client of a run is the one of its project (`embedded` when it has none)
    list = list.filter((r) => clients.keep({ client: clientOf(r.project) }));
    // every parameter of the page (`limit`, `offset`, `sort`) answers a page with its total; none of them answers the whole history
    return page(list.map(publicRun), { natural: !query.has('sort'), by: { created_at: (r) => r.created_at ?? r.started_at ?? '' } });
  },
  'GET /api/runs/{id}': ({ params }) => {
    const r = db.runs.find((x) => x.id === params.id);
    return r ? [200, { run: publicRun(r), queue_position: 0 }] : err(404, 'not_found', 'run not found');
  },
  'DELETE /api/runs/{id}': ({ params }) => {
    const i = db.runs.findIndex((x) => x.id === params.id);
    if (i < 0) return err(404, 'not_found', 'run not found');
    if (['queued', 'running'].includes(db.runs[i].state)) return err(409, 'conflict', 'run is active');
    db.runs.splice(i, 1);
    save();
    return [204];
  },
  'POST /api/runs/{id}/cancel': ({ params }) => {
    const r = db.runs.find((x) => x.id === params.id);
    if (!r) return err(404, 'not_found', 'run not found');
    if (!['queued', 'running'].includes(r.state)) return err(409, 'conflict', 'run already finished');
    (timers.get(r.id) ?? []).forEach(clearTimeout);
    setState(r, 'cancelled');
    return [200, { run: publicRun(r) }];
  },
  'POST /api/runs/delete': ({ body }) => {
    const ids = new Set(body?.ids ?? []);
    const before = db.runs.length;
    db.runs = db.runs.filter((r) => !ids.has(r.id) || ['queued', 'running'].includes(r.state));
    save();
    return [200, { deleted: before - db.runs.length }];
  },

  'GET /api/settings': () => [200, settingsBody()],
  'PUT /api/settings': ({ body }) => {
    // db.settings keeps what the person saved, under the names of the request; the answer is built from it.
    // An empty text removes a setting, as on the server.
    const refused = musicBackend.checkSettings(body) ?? models3d.checkSettings(body) ?? checkMetadata(body) ?? checkImportHosts(body) ?? checkImportSearch(body) ?? ageModels.checkSetting(body);
    if (refused) return refused;
    const before = musicBackend.backendsBefore();
    const modelBackendBefore = db.settings.model3d_backend;
    ageModels.applySetting(body);
    for (const [key, value] of Object.entries(body ?? {})) {
      if (key === 'age_check_model') continue;
      if (value === '' || value === null) delete db.settings[key];
      else db.settings[key] = value;
    }
    musicBackend.afterSettings(before, body);
    models3d.afterSettings(modelBackendBefore, body);
    save();
    return [200, settingsBody()];
  },
  'GET /api/environment': () => [200, { ...withMusicEnvironment(db, fx.environment()), edition: isPublicEdition() ? 'public' : 'private', tokens: { ...KEYS }, token_sources: Object.fromEntries(Object.entries(KEYS).filter(([, on]) => on).map(([service]) => [service, 'file'])) }],
  'PUT /api/tokens/{service}': ({ params, body }) => {
    if (!(params.service in KEYS) || (params.service === 'civitai' && isPublicEdition())) return err(404, 'not_found', `no download key for "${params.service}"`);
    if (!body || typeof body.token !== 'string' || !body.token.trim()) return err(400, 'invalid_request', 'token: the key');
    KEYS[params.service] = true;
    return [204, null];
  },
  'DELETE /api/tokens/{service}': ({ params }) => {
    if (!(params.service in KEYS) || (params.service === 'civitai' && isPublicEdition())) return err(404, 'not_found', `no download key for "${params.service}"`);
    KEYS[params.service] = false;
    return [204, null];
  },
  'POST /api/install/manage': () => err(403, 'forbidden', 'The page would open on the machine of the server, not on yours: use the command shown in the installation card.'),
  'GET /api/music/engines': () => {
    const base = fx.engines();
    for (const engine of musicBackend.ENGINES) base.engines[engine] = musicBackend.engineEntry(engine);
    base.engines.clap = musicBackend.clapEntry();
    base.engines.chatbox = chatbox.serviceOf(db);
    // the parts a split of the songs of each generator gives: only ACE-Step's give guitar and keyboard too
    const four = ['vocals', 'drums', 'bass', 'other'];
    base.split_parts = { 'ace-step': [...four, 'guitar', 'keyboard'], heartmula: four, diffrhythm2: four, 'ace-music': four, yue2: four, 'stable-audio': four };
    return [200, base];
  },
  ...musicBackend.handlers,
  // the voice service of the reference voices is one more engine that starts and stops from here (it keeps its state in the library, not in the music backend)
  'POST /api/music/engines/{engine}/start': (ctx) => {
    if (ctx.params.engine !== 'chatbox') return musicBackend.handlers['POST /api/music/engines/{engine}/start'](ctx);
    if (chatbox.serviceOf(db).reason === 'no_service' || chatbox.installedEngines().length === 0) return [422, { error: { code: 'validation_failed', message: `chatbox cannot be started: ${chatbox.serviceOf(db).detail}`, reason: chatbox.serviceOf(db).reason } }];
    chatbox.startService(db, save);
    return [202, { container: chatbox.serviceOf(db).container }];
  },
  'POST /api/music/engines/{engine}/stop': (ctx) => {
    if (ctx.params.engine !== 'chatbox') return musicBackend.handlers['POST /api/music/engines/{engine}/stop'](ctx);
    db.chatbox ??= { voices: {}, running: false };
    db.chatbox.running = false;
    save();
    return [200, { container: { state: 'stopped' } }];
  },
  ...chatbox.chatboxHandlers({ db, save, ts, err }),
  'GET /api/models/availability': () => [200, fx.availability()],
  'GET /api/assist/music-tags': () => [200, fx.musicTags()],
  'GET /api/music/recognizers': () => [200, fx.musicRecognizers()],
  // The music assistant and the listening to a piece of a song: fixed rules, no model (the dataset assistant has its own route).
  'POST /api/assist': ({ body }) => {
    const [status, answer] = fx.musicAssist(body);
    return [status, answer];
  },
  'POST /api/assist/listen': ({ query }) => [200, fx.musicListen(query.get('method') ?? 'whisper')],
  // The dataset import (a JSON list of entries, or an HTML page with a list), read the way the server does for its two modes: the preview creates nothing,
  // the confirm creates the project and never overwrites an id.
  'POST /api/import/preview': ({ body }) => {
    const bad = badDescriptions(body?.descriptions);
    if (bad) return bad;
    const badPicture = picturesProblem(body?.pictures);
    if (badPicture) return err(400, 'invalid_request', badPicture);
    if (body?.mode === 'models3d') {
      const models = readModelsDataset(String(body?.content ?? ''), { adultKept: process.env.MOCK_ADULT === '1' });
      if (models === null) return err(422, 'unprocessable', 'the file is not a JSON or HTML dataset');
      return models.refused ?? [200, models];
    }
    const read = fx.readDataset(String(body?.content ?? ''), body?.mode === 'music' ? 'music' : body?.mode === 'motion' ? 'motion' : 'video', body?.descriptions ?? {}, body?.pictures ?? {});
    return read ? [200, read] : err(422, 'unprocessable', 'the file is not a JSON or HTML dataset');
  },
  'POST /api/import/confirm': ({ body }) => {
    if (badId(body?.id)) return err(400, 'invalid_request', 'invalid project id');
    if (typeof body?.yaml !== 'string' || !body.yaml.trim()) return err(400, 'invalid_request', 'yaml is required');
    // `client`: who makes the project, written as the `client:` of its scenes.yaml (it replaces one the YAML has); a name that does not fit is a 422 and nothing is created
    if (body.client !== undefined && !(typeof body.client === 'string' && CLIENT_RE.test(body.client))) return err(422, 'validation_failed', `client: "${body.client}" is not a client name: ${CLIENT_RE.source}`);
    // as the real server: a scene that asks to animate needs the animation engine of the defaults, which the draft of an import leaves for the person to fill in
    const animated = /^ {2}- id: "?([^"\n]+)"?\n(?:(?! {2}- id:).*\n)*? {4}animate: true/m.exec(body.yaml);
    if (animated && !/^defaults:\n(?: {2}.*\n)*? {2}animate:/m.test(body.yaml)) return err(422, 'validation_failed', `config: scene "${animated[1]}" has animate: true but defaults.animate is not set`);
    if (db.projects[body.id]) return err(409, 'conflict', `project "${body.id}" already exists`);
    const imported = parse(body.yaml).value;
    const modelsIssue = imported ? modelsProblem(imported) : null;
    if (modelsIssue) return err(422, 'validation_failed', `config: ${modelsIssue}`);
    // a picture an entry names has to be in the project's sources, which an import cannot carry: a new project is refused with it
    const missingPicture = (imported?.models ?? []).findIndex((m) => typeof m?.image === 'string');
    if (missingPicture >= 0) return err(422, 'validation_failed', `config: models[${missingPicture}].image: "${imported.models[missingPicture].image}" is not in the project's sources`);
    // the pictures the scenes start from (`image`, `retouch`, `refresh`): written to sources/ before the file is validated, so a scene that names one that is not there is a 422
    const badPicture = picturesProblem(body.pictures);
    if (badPicture) return err(400, 'invalid_request', badPicture);
    const givenPictures = body.pictures ?? {};
    for (const [name, scene] of namedPictures(Array.isArray(imported?.scenes) ? imported.scenes : [])) {
      if (!(name in givenPictures)) return err(422, 'validation_failed', `config: scene "${scene}": "${name}" is not in the project's sources`);
    }
    // the 3D scenes the YAML names: written to sources/ before it is validated, and nothing is created when one does not pass
    const badFiles = badDescriptions(body.descriptions) ?? unsatisfiedScenes(body.yaml, body.descriptions ?? {});
    if (badFiles) return badFiles;
    if (body.descriptions) Object.assign(filesOf(body.id), body.descriptions);
    storePictures(body.id, givenPictures);
    db.projects[body.id] = body.client === undefined ? body.yaml : withClient(body.yaml, body.client);
    db.updated[body.id] = ts();
    save();
    return [201, { id: body.id }];
  },
  'GET /api/assets': () => (advanceDownloads(db), [200, withCustomAssets(db, fx.assets())]),
  'GET /api/assets/catalog': () => [200, withMusicEngines(db, withLicences(db, withIdeogram(db, fx.catalog())))],
  'GET /api/machine': () => [200, machineReport()],
  'GET /api/downloads': () => (advanceDownloads(db), [200, { downloads: db.downloads }]),
  'GET /api/downloads/{id}': ({ params }) => {
    advanceDownloads(db);
    const download = db.downloads.find((d) => d.id === params.id);
    return download ? [200, { download }] : err(404, 'not_found', `no download "${params.id}"`);
  },
  'GET /api/storage': ({ query }) => {
    const bad = listQuery(query);
    if (bad) return bad;
    const overview = fx.storage(Object.keys(db.projects).filter(wanted(query)), clientOf);
    for (const row of overview.projects) if (kindOf(row.id)) row.kind = kindOf(row.id);
    // The animations (managed=all) have a size of their own and their folder, like any project.
    const pieces = animationRows(query, (p) => !query.get('client') || query.get('client').split(',').includes(p.client));
    overview.projects.push(...pieces.map((p) => ({ id: p.id, client: p.client, kind: p.kind, total_bytes: 8 * 1024 * 1024 })));
    overview.media.projects.push(...pieces.map((p) => ({ id: p.id, folder: `/srv/demo/media/${p.id}` })));
    return [200, overview];
  },
  // The clips the projects kept: the ones of a rendered animation appear with `managed=all` (a piece keeps one clip, `piece`, with `project_kind: music_motion`).
  'GET /api/clips': ({ query }) => {
    const bad = listQuery(query);
    if (bad) return bad;
    const only = query.get('project');
    const clips = animationRows(query)
      .map((p) => ({ p, rec: db.pieces[p.id] }))
      .filter(({ p, rec }) => rec?.rendered_at && p.id !== query.get('exclude') && (!only || only === p.id))
      .map(({ p, rec }) => ({ project: p.id, scene: 'piece', kind: 'clip', size: 6 * 1024 * 1024, modified: rec.rendered_at, client: p.client, project_kind: 'music_motion' }));
    return [200, { clips }];
  },
  'GET /api/projects/{id}/storage': () => [200, fx.projectStorage()],
  'GET /api/stats': ({ query }) => {
    const modes = modesOf(query.get('mode'));
    if (modes?.problem) return modes.problem;
    // the filters of one project and of the types; `since`/`until` are not applied: the mock answers its whole history, which is what "a wide since" asks for
    const project = query.get('project');
    const runs = db.runs.filter((r) => (!modes || modes.has(runModeOf(r))) && (!project || r.project === project));
    const result = fx.stats(runs);
    if (project) {
      // what a project's statistics add: the median and the phases of the finished runs (compose, synth, export)
      const finished = result.run_durations.filter((r) => r.state === 'succeeded').map((r) => r.seconds).sort((a, b) => a - b);
      const mean = finished.length ? finished.reduce((a, b) => a + b, 0) / finished.length : undefined;
      result.duration = { runs: finished.length, total_seconds: finished.reduce((a, b) => a + b, 0), ...(mean !== undefined ? { mean_seconds: mean, median_seconds: finished[Math.floor(finished.length / 2)] } : {}) };
      result.project = project;
      result.phases = finished.length
        ? [['compose', 0.1], ['synth', 0.8], ['export', 0.1]].map(([phase, share], i) => ({ phase, executions: finished.length, reused: i === 0 ? 1 : 0, total_seconds: Math.round(result.duration.total_seconds * share), mean_seconds: Math.round(mean * share) }))
        : [];
    }
    return [200, result];
  },
  'GET /api/runs/{id}/resources': () => [200, fx.runResources()],
  'GET /api/settings/monitoring': () => [200, fx.monitoring()],
  'GET /api/settings/database': () => [200, fx.database()],
  ...database.handlers,
  ...dataHandlers({ db, save, ts, speed: SPEED }).handlers,
  ...catalogHandlers({ db, save, ts }).handlers,
  ...ideogramHandlers({ db, save, ts }).handlers,
  ...recipeHandlers({ db, readDataset: fx.readDataset, installPlan: importPlans.planFor }),
  ...importPlans.handlers,
  ...shotPromptHandlers({ db }),
  ...ageModels.handlers,
  'GET /api/projects/{id}/export': ({ params, query }) => {
    if (db.projects[params.id] === undefined) return err(404, 'not_found', `project "${params.id}" not found`);
    const format = query.get('format');
    if (format !== 'dataset' && format !== 'zip') return err(400, 'invalid_request', 'format: dataset or zip');
    const badStrip = checkStrip(query.get('strip'));
    if (badStrip) return badStrip;
    if (format === 'zip') {
      // the placeholder zip says which project it was and whether the sources were asked without their recipe (the package preview reads it back)
      return [200, Buffer.from(`PK mock export ${params.id} ${format} strip=${query.get('strip') ?? ''}`), 'application/zip', { 'Content-Disposition': `attachment; filename="${params.id}.zip"` }];
    }
    // the dataset: a tuple [id, title, lora_info, full_prompt] for each song (music) or scene
    const definition = parse(String(db.projects[params.id])).value ?? {};
    const music = definition.output?.mode === 'music';
    const items = (music ? definition.tracks : definition.scenes) ?? [];
    if (!items.length) return err(422, 'unprocessable', `project "${params.id}" has no ${music ? 'songs' : 'scenes'} to export`);
    const lines = (item) => (music ? [item.lyrics ? `Lyrics: ${String(item.lyrics).trim()}` : '', item.vocal_language ? `Language: ${item.vocal_language}` : '', item.variants ? `Variants: ${item.variants}` : ''] : [item.prompt ?? '']).filter(Boolean);
    const dataset = items.map((item) => [String(item.id), String(item.title ?? item.id), '', [item.prompt ?? item.title ?? '', ...lines(item)].filter(Boolean).join('\n')]);
    const notes = ['models, voice and resolution are not carried', ...(music ? ['mixes and favorites are not carried'] : ['camera and look are not carried'])];
    return [200, dataset, 'application/json', { 'Content-Disposition': `attachment; filename="${params.id}.json"`, 'X-Export-Notes': encodeURIComponent(JSON.stringify(notes)), 'X-Export-Count': String(dataset.length) }];
  },
  // A project package: the preview says what it brings (nothing is created), the confirm creates the project from what the placeholder zip names.
  'POST /api/import/package/preview': ({ body }) => {
    const origin = /^PK mock export (\S+)/.exec(body?.raw ?? '');
    if (!origin) return err(422, 'unprocessable', 'not a project package');
    const text = db.projects[origin[1]];
    const definition = text === undefined ? {} : (parse(String(text)).value ?? {});
    let suggested = origin[1];
    for (let n = 2; db.projects[suggested]; n++) suggested = `${origin[1]}-${n}`;
    return [200, { project: origin[1], suggested_id: suggested, id_taken: Boolean(db.projects[origin[1]]), mode: definition.output?.mode ?? 'music', scenes: (definition.scenes ?? []).length, tracks: (definition.tracks ?? []).length, sources: 0, recipe: {}, install: null, unknown: null, problems: null, ready: true }];
  },
  'POST /api/import/package/confirm': ({ query, body }) => {
    const origin = /^PK mock export (\S+)/.exec(body?.raw ?? '');
    const id = query.get('id');
    if (!origin) return err(422, 'unprocessable', 'not a project package');
    if (badId(id)) return err(400, 'invalid_request', 'invalid project id');
    if (db.projects[id]) return err(409, 'conflict', `project "${id}" already exists`);
    db.projects[id] = db.projects[origin[1]] ?? `project: ${id}\noutput:\n  mode: music\ntracks: []\n`;
    db.updated[id] = ts();
    save();
    return [201, { id, ready: true, install: null, unknown: null }];
  },
  ...licencesMade.handlers,
  ...musicEngineHandlers({ db, save, ts, next: licencesMade.handlers, keys: KEYS }).handlers,
  ...installHandlers(),
  ...videoclip.handlers,
  ...clientsHandlers({
    db,
    save,
    // everything the server shows with a label: the projects, the animations, the generations, the edits and the 3D generations
    items: () => [
      ...Object.keys(db.projects).map((id) => ({ client: clientOf(id), kind: 'projects', at: db.updated?.[id] ?? '' })),
      ...Object.values(db.pieces ?? {}).map((r) => ({ client: r.client ?? 'embedded', kind: 'animations', at: r.updated_at ?? r.created_at ?? '' })),
      ...Object.values(db.generations ?? {}).map((r) => ({ client: r.request?.client ?? 'unknown', kind: 'generations', at: r.created_at })),
      ...Object.values(db.edits ?? {}).map((r) => ({ client: r.request?.client ?? 'unknown', kind: 'image_edits', at: r.created_at })),
      ...Object.values(db.videoEdits ?? {}).map((r) => ({ client: r.request?.client ?? 'unknown', kind: 'video_edits', at: r.created_at })),
      ...Object.values(db.models3d?.generations ?? {}).map((r) => ({ client: r.client ?? 'unknown', kind: 'model_generations', at: r.finished_at ?? r.created_at })),
    ],
  }),
  ...generationHandlers({ db, save, ts, speed: SPEED }),
  ...videoEditHandlers({ db, save, ts, speed: SPEED }),
  // The generations and the video edits in one list, newest first, each with its `kind`: what a screen needs to page, search and filter both without merging two lists.
  'GET /api/video/history': ({ query, page }) => {
    const kinds = ['generation', 'video_edit'];
    if (query.has('kind') && !kinds.includes(query.get('kind'))) return err(400, 'invalid_request', `kind: one of ${kinds.join(', ')}`);
    const clients = clientFilter(query);
    if (clients.error) return clients.error;
    const all = new URLSearchParams();
    const pick = (handler, kind) => (handler({ query: all, page: (list) => [200, list] })[1] ?? []).map((item) => ({ ...item, kind }));
    const history = [...pick(handlers['GET /api/generations'], 'generation'), ...pick(handlers['GET /api/video-edits'], 'video_edit')]
      .filter((item) => (!query.has('kind') || item.kind === query.get('kind')) && clients.keep(item))
      .sort((a, b) => (a.created_at === b.created_at ? (a.id < b.id ? 1 : -1) : a.created_at < b.created_at ? 1 : -1));
    return page(history, { natural: !query.has('sort'), search: [(item) => item.request?.prompt ?? item.request?.instruction ?? item.request?.settings?.prompt ?? ''] });
  },
  ...motionPageHandlers({ db }),
  ...blenderDescriptionHandlers({ db }),
  ...datasetAssistHandlers({ db }),
  ...models3d.handlers,
  // the songs the person brings to a music project: after the 3D module, whose source routes it wraps for the music projects
  ...ownSongsAndVideos,
  ...storyHandlers({ db, save, ts, parse, modeOf, hasActiveRun, speed: SPEED }),
  ...transcribeHandlers({ db }),
  ...musicMotionHandlers({ db, save, ts, speed: SPEED, models3d }),
  ...usageHandlers({ db, save }),
};

// Queued runs start as soon as the active one ends (checked every 300 ms).
setInterval(() => {
  if (db.runs.some((r) => r.state === 'running' || (r.state === 'queued' && !r.waiting))) return;
  const next = [...db.runs].reverse().find((r) => r.state === 'queued' && r.waiting);
  if (next) {
    next.waiting = false;
    simulate(next);
  }
}, 300).unref();

// ---------------------------------------------------------------- generic responses from the spec
const resolveRef = (s) => {
  let guard = 0;
  while (s?.$ref && guard++ < 20) s = s.$ref.replace('#/', '').split('/').reduce((o, k) => o?.[k], spec);
  return s;
};
function example(schema, depth = 0) {
  const s = resolveRef(schema);
  if (!s || depth > 5) return null;
  if (s.example !== undefined) return s.example;
  if (s.default !== undefined) return s.default;
  if (s.enum) return s.enum[0];
  if (s.allOf) return Object.assign({}, ...s.allOf.map((x) => example(x, depth + 1)));
  if (s.oneOf || s.anyOf) return example((s.oneOf ?? s.anyOf)[0], depth + 1);
  switch (s.type) {
    case 'string':
      return s.format === 'date-time' ? ts() : '';
    case 'integer':
    case 'number':
      return 0;
    case 'boolean':
      return false;
    case 'array':
      return [];
    default: {
      const out = {};
      for (const [k, v] of Object.entries(s.properties ?? {})) out[k] = example(v, depth + 1);
      return out;
    }
  }
}
function genFor(method, path) {
  const op = spec.paths[path]?.[method.toLowerCase()];
  const codes = Object.keys(op?.responses ?? {}).filter((c) => c.startsWith('2')).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const code = codes[0] ?? '200';
  const res = resolveRef(op?.responses?.[code]);
  const json = res?.content?.['application/json']?.schema;
  return json ? example(json) : undefined;
}
function generic(method, path) {
  const op = spec.paths[path]?.[method.toLowerCase()];
  const codes = Object.keys(op?.responses ?? {}).filter((c) => c.startsWith('2')).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const code = Number(codes[0] ?? 200);
  const res = resolveRef(op.responses?.[codes[0]]);
  if (res?.content?.['text/event-stream']) return [200, '', 'text/event-stream'];
  const body = genFor(method, path);
  return body === undefined ? [code] : [code, body];
}

// ---------------------------------------------------------------- routing
const routes = Object.keys(spec.paths).map((p) => {
  const names = [];
  const re = new RegExp('^' + p.replace(/\{(\w+)\}/g, (_, n) => (names.push(n), '([^/]+)')).replace(/\/\{path\}$/, '') + '$');
  return { path: p, re, names, wildcard: p.endsWith('{path}') };
});
// A path with a literal segment wins over one with a parameter in its place (`/sources/model` over `/sources/{name}`), whatever the order of the contract.
const specific = [...routes].sort((a, b) => Number(a.wildcard) - Number(b.wildcard) || (a.names.length > b.names.length ? 1 : a.names.length < b.names.length ? -1 : 0));
function match(pathname) {
  for (const r of specific) {
    if (r.wildcard) {
      const base = r.path.replace('{path}', '').replace(/\{(\w+)\}/g, '([^/]+)');
      const m = new RegExp('^' + base + '(.+)$').exec(pathname);
      if (m) {
        const names = [...r.path.matchAll(/\{(\w+)\}/g)].map((x) => x[1]);
        return { path: r.path, params: Object.fromEntries(names.map((n, i) => [n, decodeURIComponent(m[i + 1])])) };
      }
      continue;
    }
    const m = r.re.exec(pathname);
    if (m) return { path: r.path, params: Object.fromEntries(r.names.map((n, i) => [n, decodeURIComponent(m[i + 1])])) };
  }
  return null;
}

const cors = (res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  // A browser dashboard on another origin reads the page headers and the name of a download only if they are exposed.
  res.setHeader('Access-Control-Expose-Headers', 'X-Total-Count, Link, Content-Disposition, X-Export-Notes, X-Export-Count');
};
const readBody = (req) =>
  new Promise((ok) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const raw = Buffer.concat(chunks);
      const type = req.headers['content-type'] ?? '';
      if (type.includes('json')) {
        try {
          return ok(JSON.parse(raw.toString() || 'null'));
        } catch {
          return ok(undefined);
        }
      }
      ok(raw.length ? { raw: raw.toString('latin1'), buffer: raw, type } : undefined);
    });
  });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * The only GET routes that accept `?ticket=` in place of the token (media elements and event streams cannot send a header): the list of `ticketRoutes` of veritmo's internal/server/core_auth.go, plus the audio of a
 * sound of a kit (the one that is being added there). Any other route answers 401 with a ticket and no token. Keep it equal to the server's.
 */
const TICKET_ROUTES = [
  /^\/api\/runs\/[^/]+\/events$/,
  /^\/api\/downloads\/[^/]+\/events$/,
  /^\/api\/music\/installs\/[^/]+\/events$/,
  /^\/api\/projects\/[^/]+\/artifacts\/.+$/,
  /^\/api\/reviews\/[^/]+\/findings\/[^/]+\/frame$/,
  /^\/api\/motions\/[^/]+\/preview$/,
  /^\/api\/music-motion\/references\/[^/]+\/frames\/[^/]+$/,
  /^\/api\/music-motion\/part-drafts\/[^/]+\/preview\/[^/]+$/,
  /^\/api\/models3d\/models\/[^/]+\/[^/]+\/thumbnail$/,
  /^\/api\/music-motion\/pieces\/[^/]+\/backgrounds\/[^/]+\/file$/,
  /^\/api\/music-motion\/pieces\/[^/]+\/backgrounds\/[^/]+\/frame$/,
  /^\/api\/music-motion\/pieces\/[^/]+\/backgrounds\/[^/]+\/thumbs$/,
  /^\/api\/models3d\/models\/[^/]+\/[^/]+\/file$/,
  /^\/api\/music\/kits\/[^/]+\/sounds\/[^/]+\/audio$/,
  /^\/api\/usage\/export\.csv$/,
];
const takesTicket = (method, path) => method === 'GET' && TICKET_ROUTES.some((re) => re.test(path));

createServer(async (req, res) => {
  cors(res);
  if (req.method === 'OPTIONS') return res.writeHead(204).end();
  const url = new URL(req.url, 'http://x'); // NOSONAR: only a base to parse the path and the query; nothing is requested
  const log = (code) => console.log(`${req.method} ${url.pathname}${url.search} -> ${code}`);
  const send = (status, body, type = 'application/json', headers = {}) => {
    log(status);
    if (body === undefined) return res.writeHead(status, headers).end();
    res.writeHead(status, { 'Content-Type': type, ...headers });
    res.end(type === 'application/json' ? JSON.stringify(body) : body);
  };

  if (!url.pathname.startsWith('/api/')) return send(404, ...err(404, 'not_found', 'mock server only serves /api').slice(1));
  if (LATENCY) await sleep(LATENCY);

  const hit = match(url.pathname);
  if (!hit) return send(...err(404, 'not_found', `no such endpoint: ${url.pathname}`));
  const op = spec.paths[hit.path][req.method.toLowerCase()];
  if (!op) return send(...err(405, 'method_not_allowed', `${req.method} not allowed on ${hit.path}`));

  const open = url.pathname === '/api/health' || (op.security && op.security.length === 0);
  if (TOKEN && !open) {
    // a ticket replaces the token only on the GET routes the real server takes it on (`ticketRoutes` of veritmo's internal/server/core_auth.go), not on whatever the contract lists
    const ticketOk = !!url.searchParams.get('ticket') && takesTicket(req.method, url.pathname);
    const ok = req.headers.authorization === `Bearer ${TOKEN}` || ticketOk;
    if (!ok) return send(...err(401, 'unauthorized', 'missing or invalid token'));
  }

  // SSE of a run
  if (req.method === 'GET' && hit.path === '/api/runs/{id}/events') {
    const run = db.runs.find((r) => r.id === hit.params.id);
    if (!run) return send(...err(404, 'not_found', 'run not found'));
    log('200 (sse)');
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    for (const ev of run.events) sse(res, null, ev);
    sse(res, 'run-state', { id: run.id, state: run.state, ...(run.artifact ? { artifact: run.artifact } : {}) });
    if (run.state !== 'queued' && run.state !== 'running') {
      res.write('event: stream-end\ndata: {}\n\n');
      return res.end();
    }
    if (!listeners.has(run.id)) listeners.set(run.id, new Set());
    listeners.get(run.id).add(res);
    req.on('close', () => listeners.get(run.id)?.delete(res));
    return;
  }

  // SSE of an install of a music engine
  if (req.method === 'GET' && hit.path === '/api/music/installs/{id}/events') {
    const job = musicBackend.find(hit.params.id);
    if (!job) return send(...err(404, 'not_found', `install "${hit.params.id}" not found`));
    log('200 (sse)');
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    return musicBackend.stream(job, res);
  }

  // What the model chose for a scene made with `auto`: the record exists once a run of the project has ended.
  const choice = hit.path.endsWith('/artifacts/{path}') ? /^\/api\/projects\/([^/]+)\/artifacts\/motion\/([^/]+)\.choice\.json$/.exec(url.pathname) : null;
  if (choice) {
    const [, projectId, sceneId] = choice;
    const made = db.projects[projectId] !== undefined && db.runs.some((r) => r.project === projectId && r.state === 'succeeded') ? motionChoice(parse(db.projects[projectId]).value, decodeURIComponent(sceneId)) : null;
    return made ? send(200, made) : send(...err(404, 'not_found', 'no record of a choice for that scene'));
  }

  // The 3D scene a generation of the option blender was made from: its description, as the input the generation lists.
  const scene = hit.path.endsWith('/artifacts/{path}') ? /^\/api\/projects\/([^/]+)\/artifacts\/sources\/[^/]+\.scene\.json$/.exec(url.pathname) : null;
  if (scene && db.generations[scene[1]]?.scene) return send(200, db.generations[scene[1]].scene);

  // The manifest of a music project whose songs the person brought (the mock makes no other music).
  const ownMade = hit.path.endsWith('/artifacts/{path}') ? /^\/api\/projects\/([^/]+)\/artifacts\/out\/([^/]+)\/manifest\.json$/.exec(url.pathname) : null;
  const ownMan = ownMade && ownMade[1] === ownMade[2] ? ownManifest(db, ownMade[1]) : null;
  if (ownMan) return send(200, ownMan);

  // What a run of a 3D models project left: the models and the manifest of `out/<project>/`.
  const made = hit.path.endsWith('/artifacts/{path}') ? /^\/api\/projects\/([^/]+)\/artifacts\/out\/([^/]+)\/([^/]+)$/.exec(url.pathname) : null;
  if (made && outFiles(db, made[1]).includes(decodeURIComponent(made[3])) && made[1] === made[2]) {
    const name = decodeURIComponent(made[3]);
    if (name === 'manifest.json') return send(200, manifestOf(db, made[1]));
    const model = db.models3dOut[made[1]].models.find((m) => m.file.endsWith(`/${name}`));
    const data = makeGlb({ triangles: Math.min(model.triangles, 5000) });
    log(200);
    res.writeHead(200, { 'Content-Type': 'model/gltf-binary', 'Content-Length': data.length, 'Content-Disposition': `attachment; filename="${name}"` });
    return res.end(data);
  }

  // The pieces.json of a chop: the manifest with the treatment and the prompts the director wrote.
  const chopped = hit.path.endsWith('/artifacts/{path}') ? /^\/api\/projects\/([^/]+)\/artifacts\/out\/chop\/([^/]+)\/pieces\.json$/.exec(url.pathname) : null;
  if (chopped) {
    const json = videoclip.piecesJson(decodeURIComponent(chopped[1]), `out/chop/${decodeURIComponent(chopped[2])}`);
    return json ? send(200, json) : send(...err(404, 'not_found', 'the song has not been chopped'));
  }

  if (hit.path.endsWith('/artifacts/{path}')) {
    const ext = (url.pathname.match(/\.([a-z0-9]+)$/i) ?? [])[1]?.toLowerCase() ?? '';
    const file = { png: 'png', jpg: 'png', jpeg: 'png', webp: 'png', gif: 'png', mp4: 'mp4', webm: 'mp4', mov: 'mp4', mp3: 'mp3', wav: 'mp3', ogg: 'mp3', flac: 'mp3', m4a: 'mp3' }[ext];
    if (!file) return send(...err(404, 'not_found', 'the mock server only has placeholder pictures, videos and songs'));
    const type = { png: 'image/png', mp4: 'video/mp4', mp3: 'audio/mpeg' }[file];
    // `strip` serves the picture or the video without the recipe the mock writes in them (the marker the import of a file reads).
    const strip = url.searchParams.get('strip');
    const badStrip = checkStrip(strip);
    if (badStrip) return send(...badStrip);
    // The finished pieces of the animation dataset play the sample video; every other video is the placeholder.
    const sample = isSampleVideo(url.pathname);
    const data = sample ? readFileSync(SAMPLE_VIDEO_FILE) : withRecipe(file, readFileSync(resolve(here, `assets/placeholder.${file}`)), strip !== null);
    log(200);
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length, 'Accept-Ranges': 'none' });
    return res.end(data);
  }

  // The preview of a motion of the library is a small video: the placeholder one, once the motion exists.
  if (hit.path === '/api/motions/{id}/preview') {
    if (!db.motions?.[hit.params.id]) return send(...err(404, 'not_found', `motion "${hit.params.id}" not found`));
    const data = readFileSync(resolve(here, 'assets/placeholder.mp4'));
    log(200);
    res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': data.length, 'Accept-Ranges': 'none' });
    return res.end(data);
  }

  // a file over the limit is refused without reading it
  if (hit.path === '/api/import/file' && Number(req.headers['content-length'] ?? 0) > MAX_FILE_BYTES) {
    req.resume();
    return send(...err(413, 'payload_too_large', 'the file is larger than 512 MB'));
  }
  const body = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) ? await readBody(req) : undefined;
  const h = handlers[`${req.method} ${hit.path}`];
  const page = pager(spec, op, url);
  let out = h ? await h({ params: hit.params, query: url.searchParams, body, page, url, headers: req.headers }) : generic(req.method, hit.path);
  // A list the mock has no data for answers an empty page (validated, with its headers) when it was asked for one.
  if (!h && req.method === 'GET' && isPaged(spec, op) && Array.isArray(out[1])) out = page(out[1]);
  send(...out);
}).listen(PORT, HOST, () => {
  console.log(`mock Veritmo API on http://${HOST}:${PORT}  (${Object.keys(spec.paths).length} paths from openapi.yaml)`);
  console.log(`projects: ${Object.keys(db.projects).join(', ')}${TOKEN ? '  [token required]' : ''}${PERSIST ? `  [persist: ${PERSIST}]` : ''}`);
});

// Stopped by a signal, the mock leaves through `process.exit`: that is when Node writes the coverage of this process, and the tests start the
// mock as a child, so without it everything they run here would count as untested.
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => process.exit(0));
