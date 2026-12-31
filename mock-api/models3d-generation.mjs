

const err = (status, code, message, reason) => [status, { error: { code, message, ...(reason ? { reason } : {}) } }];

const ENGINES = ['triposr', 'sf3d'];
const VERSION = { triposr: 'triposr@3f1c9a2', sf3d: 'sf3d@8d41e07' };
/** What an engine reports as its version when the .NET service runs it. */
const VERSION_NET = { triposr: 'triposr-net@0.1.0', sf3d: 'sf3d-net@0.1.0' };
const GB = 1e9;
const BACKENDS = ['dotnet', 'docker'];
/** What each backend of an engine needs, in the order a person fixes it, and what each part takes on the disk. */
const NEEDS = { dotnet: ['service', 'weights'], docker: ['docker', 'image', 'gpu_runtime', 'weights'] };
const SIZE = { triposr: { service: 0.3 * GB, image: 14 * GB, weights: 1.9 * GB }, sf3d: { service: 0.3 * GB, weights: 3.9 * GB } };
const REASON = { service: 'no_service', weights: 'no_weights', docker: 'no_docker', image: 'no_image', gpu_runtime: 'no_gpu_runtime' };
const DETAIL = { service: 'the .NET service is not published: run scripts/get-services.sh --only triposr', weights: 'the weights are not downloaded', docker: 'Docker does not answer', image: 'the Docker image is not built', gpu_runtime: 'Docker has no NVIDIA runtime' };

const REASONS = {
  not_running: (e) => `everything is there but the ${e} service is stopped`,
  key_missing: () => 'no Hugging Face key is saved: save the key of an account that accepted the licence of stabilityai/stable-fast-3d',
};

/** Reads the fields of a `multipart/form-data` body: the text parts and the file part named `image` (name and bytes). */
export function multipart(body) {
  const type = body?.type ?? '';
  const boundary = /boundary=("?)([^";]+)\1/.exec(type)?.[2];
  if (!boundary || !body?.buffer) return null;
  const fields = {};
  let image = null;
  const parts = body.buffer.toString('latin1').split(`--${boundary}`);
  for (const part of parts.slice(1)) {
    if (part.startsWith('--')) break;
    const cut = part.indexOf('\r\n\r\n');
    if (cut < 0) continue;
    const head = part.slice(0, cut);
    const value = part.slice(cut + 4).replace(/\r\n$/, '');
    const name = /name="([^"]*)"/.exec(head)?.[1];
    if (!name) continue;
    const file = /filename="([^"]*)"/.exec(head)?.[1];
    if (file !== undefined) image = { name: file, size: Buffer.byteLength(value, 'latin1') };
    else fields[name] = Buffer.from(value, 'latin1').toString('utf8');
  }
  return { fields, image };
}

export function generationHandlers({ db, lib, save, speed = 1, addGenerated, generatedNames }) {
  lib.engines ??= null;
  lib.installs ??= {};
  lib.generations ??= {};
  const mode = () => process.env.MOCK_MODEL3D ?? '';
  const noService = () => mode() === 'none';
  const unavailable503 = () => err(503, 'unavailable', 'this server has no 3D service set up');

  const dockerOk = () => process.env.MOCK_DOCKER !== '0';
  const external = () => process.env.MOCK_MODEL3D_HOST === '1';

  /** The state of the engines, made the first time it is asked: what each has (`service`, `image`, `weights`) and its own service (`running`). */
  function state() {
    if (!lib.engines || lib.engines.container) {
      const m = mode();
      // MOCK_MODEL3D_SF3D: `ready` has Stable Fast 3D complete; `key` has the Hugging Face key saved and the weights still to install (what an install needs to be asked for).
      const sfMode = process.env.MOCK_MODEL3D_SF3D;
      const sf = sfMode === 'ready';
      const key = sf || sfMode === 'key';
      lib.engines = {
        triposr: { service: m !== 'noservice', image: true, weights: m !== 'bare' && m !== 'noservice', key: true, running: m === 'running' ? { since: new Date().toISOString(), ready_at: 0 } : null },
        sf3d: { service: m !== 'noservice', image: true, weights: sf, key, running: null },
      };
    }
    return lib.engines;
  }
  /** The backend the engines run on: the one saved setting, for both (the .NET service by default). */
  const backendOf = () => db.settings?.model3d_backend ?? 'dotnet';
  const backendsOf = () => BACKENDS;
  const has = (name, part) => (part === 'docker' || part === 'gpu_runtime' ? dockerOk() : state()[name][part] === true);
  const lacks = (name, backend) => NEEDS[backend].filter((p) => !has(name, p));
  const bytesOf = (name, parts) => parts.filter((p) => SIZE[name][p]).reduce((sum, p) => sum + SIZE[name][p], 0);

  /** `BackendStatus` of one backend of an engine. */
  function backendStatus(name, backend) {
    const missing = lacks(name, backend);
    if (!missing.length) return { available: true };
    const need = bytesOf(name, missing);
    return { available: false, missing, reason: REASON[missing[0]], detail: DETAIL[missing[0]], ...(need ? { need_bytes: Math.round(need) } : {}) };
  }

  /** The state of an engine's own service, settled by the clock. */
  function containerOf(name) {
    const run = state()[name].running;
    if (!run) return { state: 'stopped' };
    return { state: Date.now() >= run.ready_at ? 'running' : 'starting', gpu: 0, port: name === 'sf3d' ? 8791 : 8790, since: run.since };
  }

  /** `EngineAvailability` of one engine. */
  function engineView(name) {
    const container = containerOf(name);
    const backends = Object.fromEntries(backendsOf(name).map((b) => [b, backendStatus(name, b)]));
    if (external()) return { available: true, mode: 'external', version: '1', container: { state: 'stopped' }, backends };
    const e = state()[name];
    const status = backends[backendOf(name)];
    if (name === 'sf3d' && !e.key) return { available: false, mode: 'local', reason: 'key_missing', detail: REASONS.key_missing(), container, backends };
    if (!status.available) return { available: false, mode: 'local', reason: status.reason, detail: status.detail, missing: status.missing, version: '1', container, backends };
    if (container.state !== 'running') return { available: false, mode: 'local', reason: 'not_running', detail: container.state === 'starting' ? `the ${name} service is starting` : REASONS.not_running(name), container, backends };
    return { available: true, mode: 'local', version: backendOf(name) === 'dotnet' ? VERSION_NET[name] : VERSION[name], container, backends };
  }

  /** The block `model3d` of `GET /api/settings`. */
  const settingsBlock = () => ({ backend: backendOf('triposr'), backend_source: db.settings?.model3d_backend ? 'setting' : 'default' });

  /** What `PUT /api/settings` checks of `model3d_backend` (`null` when it is fine); the engine that ran on the old backend is stopped by `afterSettings`. */
  function checkSettings(body) {
    if (!body || !('model3d_backend' in body)) return null;
    const value = body.model3d_backend;
    if (typeof value !== 'string' || (value !== '' && !BACKENDS.includes(value))) return err(422, 'validation_failed', 'model3d_backend: dotnet, docker or empty');
    if (value === 'docker' && !dockerOk()) return err(422, 'validation_failed', 'Docker does not answer on this machine', 'no_docker');
    if (external()) return err(409, 'conflict', 'MODEL3D_HOST names a service elsewhere: its backend is managed where it runs');
    const starting = ENGINES.find((n) => state()[n].running && Date.now() < state()[n].running.ready_at);
    if (starting) return err(409, 'conflict', `${starting} is starting: wait for it to be ready`);
    return null;
  }
  function afterSettings(before, body) {
    if (body && 'model3d_backend' in body && (body.model3d_backend || 'dotnet') !== (before || 'dotnet')) for (const n of ENGINES) state()[n].running = null;
  }

  const handlers = {
    'GET /api/models3d/engines': () => {
      if (noService()) return unavailable503();
      return [200, { engines: Object.fromEntries(ENGINES.map((n) => [n, engineView(n)])) }];
    },
  };
  /** Why an engine cannot be used now, as a run reads it before it makes anything: `null` when it can. */
  function engineProblem(name) {
    if (noService()) return { reason: 'unavailable', detail: 'this server has no 3D service set up' };
    const v = engineView(name);
    return v.available ? null : { reason: v.reason, detail: v.detail };
  }

  return { handlers, engineProblem, settingsBlock, checkSettings, afterSettings };
}
