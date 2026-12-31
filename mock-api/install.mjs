// The installation of the server, simulated (`GET /api/install`, the plan and the removal), with the rules of the contract:
// groups of programs, models and data; `keep-programs` is the items whose key starts with `model/`; `all` and any program item stop
// the server (202; the mock goes on answering, it only says so); the data needs `with_data` with the typed word and only under `all`.
// `MOCK_INSTALL=docker|none` simulates a Compose stack or a checkout with no record.
import { createHash } from 'node:crypto';
import { foundModels } from './model-fit.mjs';

const err = (status, code, message) => [status, { error: { code, message } }];
const WORDS = ['delete my data', 'borrar mis datos'];

const seed = () => ({
  programs: [
    { key: 'archive/sd/cuda', name: 'sd (CUDA)', kind: 'archive', size_bytes: 610_000_000, files: 12 },
    { key: 'archive/ffmpeg/default', name: 'FFmpeg', kind: 'archive', size_bytes: 90_000_000, files: 4 },
    { key: 'nuget/onnxruntime', name: 'ONNX Runtime', kind: 'nuget', size_bytes: 210_000_000, files: 9 },
  ],
  models: [
    { key: 'model/sd-1-5/', name: 'Stable Diffusion 1.5', kind: 'model', size_bytes: 4_000_000_000, files: 1, features: ['pictures.sd15'] },
    { key: 'model/ace-step/', name: 'ACE-Step', kind: 'model', size_bytes: 7_800_000_000, files: 14, features: ['music.ace-step'] },
    { key: 'model/whisper-base/', name: 'Whisper base', kind: 'model', size_bytes: 150_000_000, files: 1, features: ['lyrics'] },
  ],
  data: [
    { path: 'projects', size_bytes: 820_000_000 },
    { path: 'models/mi-modelo.safetensors', size_bytes: 100_000_000 },
  ],
});

export function installHandlers({ mode = process.env.MOCK_INSTALL ?? 'native' } = {}) {
  let held = seed();
  const sum = (items) => items.reduce((n, i) => n + i.size_bytes, 0);
  const all = () => [...held.programs, ...held.models];

  const unavailable = () => {
    if (mode === 'docker') return err(409, 'unsupported', 'This install was made with Docker: stop and remove it with `docker compose down` in its folder.');
    if (mode === 'none') return err(409, 'no-record', 'This folder has no install record: nothing can be removed with precision.');
    return null;
  };

  function planOf(body) {
    const mode_ = body?.mode;
    if (!['all', 'keep-programs', 'custom'].includes(mode_)) return err(400, 'invalid_request', 'mode: all, keep-programs or custom');
    if (body.with_data && mode_ !== 'all') return err(400, 'invalid_request', 'with_data: only with mode all');
    let items;
    if (mode_ === 'all') items = all();
    else if (mode_ === 'keep-programs') items = held.models;
    else items = all().filter((i) => (body.keys ?? []).includes(i.key));
    if (!items.length) return err(409, 'nothing-to-remove', 'There is nothing to remove with that choice.');
    const keys = items.map((i) => i.key);
    const withData = mode_ === 'all' && body.with_data === true;
    const plan = {
      mode: mode_,
      items: keys,
      files: items.reduce((n, i) => n + (i.files ?? 0), 0),
      freed_bytes: sum(items) + (withData ? sum(held.data) : 0),
      kept: mode_ === 'all' ? [] : [{ path: 'models/x.gguf', why: 'it was changed after it was installed' }],
      data: held.data.map((d) => ({ path: d.path, size: d.size_bytes })),
      data_deleted: withData,
      everything: mode_ === 'all',
      icons: mode_ === 'all' ? ['Veritmo.app'] : [],
      stops_server: mode_ === 'all' || items.some((i) => !i.key.startsWith('model/')),
    };
    plan.plan_id = createHash('sha256').update(JSON.stringify([plan.mode, keys, withData, plan.files])).digest('hex').slice(0, 16);
    return [200, plan];
  }

  return {
    'GET /api/install': () => {
      if (mode !== 'native') return [200, { installed: false, ...(mode === 'docker' ? { mode: 'docker' } : {}), groups: [], total_bytes: 0, launchers: [], server: { pid: 4242 } }];
      const groups = [
        { id: 'programs', size_bytes: sum(held.programs), items: held.programs },
        { id: 'models', size_bytes: sum(held.models), items: held.models },
        { id: 'data', size_bytes: sum(held.data), items: held.data },
      ];
      const found = foundModels();
      return [200, { installed: true, dir: '/home/ana/Veritmo', mode: 'native', version: '0.1.0', ...(found ? { found } : {}), groups, total_bytes: groups.reduce((n, g) => n + g.size_bytes, 0), launchers: ['Veritmo.app'], server: { pid: 4242 } }];
    },
    'POST /api/install/uninstall/plan': ({ body }) => unavailable() ?? planOf(body),
    'POST /api/install/uninstall': ({ body }) => {
      const no = unavailable();
      if (no) return no;
      if (body?.with_data && !WORDS.includes(body.confirm_text)) return err(400, 'confirm_required', 'confirm_text: type "delete my data" (or "borrar mis datos")');
      const [status, plan] = planOf(body);
      if (status !== 200) return [status, plan];
      if (plan.plan_id !== body.plan_id) return [409, { error: { code: 'plan-changed', message: 'What the folder holds is not what the plan said.' }, plan }];
      if (plan.stops_server) return [202, { state: 'scheduled', result_file: '~/.config/veritmo/last-uninstall.json' }];
      held = { ...held, models: held.models.filter((m) => !plan.items.includes(m.key)) };
      return [200, { state: 'done', removed_files: plan.files, freed_bytes: plan.freed_bytes, kept: plan.kept }];
    },
  };
}
