// The plan to get what an opened file needs, simulated like the server does (veritmo `file-recipe` phase 2): `POST /api/import/file` of a marker case carries `install_id` and
// `install`, `POST /api/import/install` starts the downloads of what the person accepted and says what it skipped, `POST /api/import/drop` takes a model nobody can download,
// and the settings keep `import_hosts`. The cases (the marker `VERITMO-MOCK:<case>` in a PNG):
//   install      a plan with every kind of decision: a model to install, one that asks for its licence, a file outside the catalog on an allowed host with no hash, one that needs a
//                key, a program, a LoRA to drop (its content is DROP_CONTENT, so a file with those bytes is the one the plan waits for) and a pickled file that is refused
//   installfull  the same plan on a disk that is too small (`fits: false`, verdict `no`)
//   installbad   a plan whose download from the allowed host ends in a failed hash check
//   installok    one model from the catalog and nothing else: once it is installed the file needs nothing and the answer has no plan
//   workflow     (not a marker: a ComfyUI workflow in the editor format, see `workflowPlan`) the models it names, each outside the catalog, with the role it has in the workflow and the licence read
//                from its Hugging Face page: a name starting `open-` is Apache-2.0 (shown, nothing to accept), one with `gated` asks for the huggingface key as well, any other is a licence to accept
//                (`hf:<owner/repo>`), and a host that is not Hugging Face is `outside:<host>`, whose licence cannot be read (the terms carry only the id)
// What was installed (a download that ended well, a file dropped) is remembered: the same file opened again no longer lists it.
// A plan lasts an hour (`MOCK_INSTALL_TTL=<ms>` to make it shorter); the downloads of the mock end at once, well or in the failure the plan carries.
import { createHash } from 'node:crypto';

import { H3_LICENCE_ID, TERMS } from './licences.mjs';

const err = (status, code, message) => [status, { error: { code, message } }];
const GB = 1_000_000_000;
const MB = 1_000_000;
const sha = (text) => createHash('sha256').update(text).digest('hex');

/** The bytes the plan's `drop` entry waits for: a file with exactly this content is accepted. */
export const DROP_CONTENT = 'VERITMO-MOCK-LORA private-style';
export const DROP_SHA = sha(DROP_CONTENT);
export const ALLOWED_HOSTS = ['huggingface.co', 'civitai.com', 'github.com'];
/** The download keys the mock has: none, as its environment says. */
const KEYS = { huggingface: false, civitai: false };

const HOST_NAME = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

/** `PUT /api/settings {import_hosts}`: host names only, no scheme, port or path; another value is a 400. Null when it is fine. */
export function checkImportHosts(body) {
  if (!body || !('import_hosts' in body)) return null;
  const list = body.import_hosts;
  if (!Array.isArray(list)) return err(400, 'invalid_request', 'import_hosts: a list of host names');
  const bad = list.find((h) => typeof h !== 'string' || !HOST_NAME.test(h.toLowerCase()));
  return bad === undefined ? null : err(400, 'invalid_request', `import_hosts: "${bad}" is not a host name (no scheme, port or path)`);
}

const present = ['Stable Diffusion 1.5'];
const items = {
  wan: { kind: 'model', action: 'install', id: 'wan5b', name: 'Wan 2.2 5B', size: 5.2 * GB, files: [{ name: 'wan2.2_5b.gguf', sha256: sha('wan'), size: 5.2 * GB }], for: ['wan2.2_5b.gguf'] },
  h3: { kind: 'model', action: 'install', id: 'video-minimax-h3-ref2va-q4', name: 'MiniMax H3 (references)', size: 14 * GB, files: [{ name: 'h3-ref2va-q4.gguf', sha256: sha('h3'), size: 14 * GB }], licence: H3_LICENCE_ID, for: ['h3-ref2va-q4.gguf'] },
  outside: { kind: 'model', action: 'install', id: '', name: 'detail-style.safetensors', size: 150 * MB, files: [{ name: 'detail-style.safetensors', url: 'https://models.example.org/detail-style.safetensors' }], outside: true, host: 'models.example.org', unverified: true, for: ['detail-style.safetensors'] },
  gated: { kind: 'model', action: 'install', id: 'civitai-gated-style', name: 'Gated style', size: 220 * MB, files: [{ name: 'gated-style.safetensors', sha256: sha('gated'), size: 220 * MB }], token: 'civitai', for: ['gated-style.safetensors'] },
  flux: { kind: 'model', action: 'install', id: 'flux-schnell', name: 'Flux schnell', size: 12 * GB, files: [{ name: 'flux-schnell.gguf', sha256: sha('flux'), size: 12 * GB }], for: ['flux-schnell.gguf'] },
  program: { kind: 'component', action: 'install', id: 'ffmpeg', name: 'FFmpeg', size: 90 * MB, for: [] },
  corrupt: { kind: 'model', action: 'install', id: '', name: 'corrupt-style.safetensors', size: 80 * MB, files: [{ name: 'corrupt-style.safetensors', url: 'https://huggingface.co/acme/styles/resolve/main/corrupt-style.safetensors' }], outside: true, host: 'huggingface.co', hash_from_host: true, for: ['corrupt-style.safetensors'] },
};
const unresolved = [
  { file: 'private-style.safetensors', role: 'lora', sha256: DROP_SHA, reason: 'it is not in the catalog and has no address: give the file', action: 'drop' },
  { file: 'old-style.ckpt', role: 'lora', reason: 'a pickled file (.ckpt, .pt) is never installed', action: 'none' },
];

/** The plan of the models an editor-format workflow names, the way the server makes it (licence read per model). */
export function workflowPlan(models, roleOf) {
  const list = [];
  const licences = new Map();
  const tokens = new Set();
  for (const m of models) {
    const url = new URL(m.url);
    const hf = url.hostname === 'huggingface.co';
    const repo = hf ? url.pathname.split('/').slice(1, 3).join('/') : '';
    const permissive = hf && m.name.startsWith('open-');
    const licence = permissive ? undefined : hf ? `hf:${repo}` : `outside:${url.hostname}`;
    const item = {
      kind: 'model', action: 'install', id: '', name: m.name, size: 600 * MB, files: [{ name: m.name, url: m.url }], outside: true, host: url.hostname, ...(hf ? { hash_from_host: true } : { unverified: true }), role: roleOf(m.directory), for: [],
      ...(permissive ? { licence_name: 'Apache-2.0', licence_url: `https://huggingface.co/${repo}` } : hf ? { licence_name: 'Other (custom terms)', licence_url: `https://huggingface.co/${repo}` } : {}),
      ...(licence ? { licence } : {}),
      ...(hf && m.name.includes('gated') ? { token: 'huggingface' } : {}),
    };
    list.push(item);
    if (licence) {
      const known = licences.get(licence) ?? { id: licence, items: [], terms: hf ? { id: licence, name: 'Other (custom terms)', url: `https://huggingface.co/${repo}`, summary: 'The model page names its own terms: read them before accepting', commercial: 'unknown' } : { id: licence, name: licence, commercial: 'unknown' } };
      known.items.push(m.name);
      licences.set(licence, known);
    }
    if (item.token) tokens.add(item.token);
  }
  return { install: list, present, licences: [...licences.values()], tokens: [...tokens], unresolved: [], disk_bytes: list.reduce((n, i) => n + i.size, 0), free_bytes: 120 * GB, fits: true, verdict: 'yes' };
}

/** The plan each marker case answers, without what was already installed; null when the file needs nothing. */
function planOf(kase, extra) {
  const sum = (list) => list.reduce((n, i) => n + i.size, 0);
  switch (kase) {
    case 'install':
    case 'installfull': {
      const list = [items.wan, items.h3, items.outside, items.gated, items.program];
      const full = kase === 'installfull';
      return {
        install: list, present, licences: [{ id: H3_LICENCE_ID, items: [items.h3.name], terms: TERMS[H3_LICENCE_ID] }], tokens: ['civitai'], unresolved,
        notes: ['The catalog file of Wan 2.2 5B is a quantised one: the picture will not be byte for byte the same'],
        disk_bytes: sum(list), free_bytes: full ? 4 * GB : 120 * GB, fits: !full, verdict: full ? 'no' : 'tight',
      };
    }
    case 'installbad':
      return { install: [items.corrupt], present, disk_bytes: items.corrupt.size, free_bytes: 120 * GB, fits: true, verdict: 'yes' };
    case 'workflow':
      return workflowPlan(extra.models, extra.roleOf);
    case 'installok':
      return { install: [items.flux], present, disk_bytes: items.flux.size, free_bytes: 120 * GB, fits: true, verdict: 'yes' };
    default:
      return null;
  }
}

/** The plan of a case with what is installed taken out of it. */
function remaining(kase, done, extra) {
  const plan = planOf(kase, extra);
  if (!plan) return null;
  const left = plan.install.filter((i) => !done.includes(i.name));
  const unresolvedLeft = (plan.unresolved ?? []).filter((u) => !done.includes(u.file));
  if (!left.length && !unresolvedLeft.length) return null;
  return {
    ...plan, install: left, unresolved: unresolvedLeft, present: [...plan.present, ...plan.install.filter((i) => done.includes(i.name)).map((i) => i.name)],
    licences: (plan.licences ?? []).filter((l) => left.some((i) => i.licence === l.id)), tokens: (plan.tokens ?? []).filter((t) => left.some((i) => i.token === t)),
    disk_bytes: left.reduce((n, i) => n + i.size, 0),
  };
}

export function importInstall({ db, save, ts }) {
  const ttl = Number(process.env.MOCK_INSTALL_TTL) || 3_600_000;
  const plans = new Map();
  let counter = 0;

  /** `{install_id, install}` for a marker case that needs something, null for the others. */
  const planFor = (kase, extra) => {
    db.importDone ??= [];
    const install = remaining(kase, db.importDone, extra);
    if (!install) return null;
    const install_id = `plan-${++counter}`;
    plans.set(install_id, { install, kase, at: Date.now() });
    return { install_id, install };
  };
  const find = (id) => {
    const plan = plans.get(String(id ?? ''));
    if (plan && Date.now() - plan.at > ttl) plans.delete(id);
    return plans.get(String(id ?? '')) ?? null;
  };
  const expired = err(404, 'not_found', 'the plan does not exist or has expired (it lasts an hour): open the file again');

  return {
    planFor,
    handlers: {
      'POST /api/import/install': ({ body }) => {
        if (!body || typeof body.install_id !== 'string' || !body.install_id) return err(400, 'invalid_request', 'install_id: the plan of an opened file');
        for (const key of ['accept_licences', 'confirm_urls']) {
          if (body[key] !== undefined && (!Array.isArray(body[key]) || body[key].some((x) => typeof x !== 'string'))) return err(400, 'invalid_request', `${key}: a list of texts`);
        }
        const plan = find(body.install_id);
        if (!plan) return expired;
        const accepted = new Set(body.accept_licences ?? []);
        const confirmed = new Set(body.confirm_urls ?? []);
        const downloads = [];
        const skipped = [];
        for (const item of plan.install.install) {
          if (item.kind === 'component') {
            skipped.push({ item: item.name, reason: 'a program is not installed here: install it from the Environment page' });
          } else if (item.licence && !accepted.has(item.licence)) {
            skipped.push({ item: item.name, reason: `its licence (${item.licence}) was not accepted` });
          } else if (item.outside && !(item.files ?? []).every((f) => confirmed.has(f.url))) {
            skipped.push({ item: item.name, reason: `its address on ${item.host} was not confirmed` });
          } else if (item.token && !KEYS[item.token]) {
            skipped.push({ item: item.name, reason: `it needs the ${item.token} key and none is set` });
          } else {
            const failed = item.name === 'corrupt-style.safetensors';
            const at = ts();
            const download = {
              id: `dl-${db.downloads.length + 1}`, state: failed ? 'failed' : 'succeeded', kind: item.name.includes('style') ? 'lora' : 'model', name: item.name, files: (item.files ?? []).map((f) => f.name),
              source: item.id ? `catalog:${item.id}` : (item.files?.[0]?.url ?? item.name), bytes: failed ? Math.round(item.size / 2) : item.size, total: item.size, created_at: at, finished_at: at,
              ...(failed ? { error: 'the file is not the one expected: its SHA-256 does not match, so it was deleted' } : {}),
            };
            db.downloads.unshift(download);
            if (!failed) db.importDone.push(item.name);
            downloads.push({ id: download.id, item: item.name });
          }
        }
        save();
        return [202, { downloads, skipped }];
      },

      'POST /api/import/drop': ({ query, body, headers }) => {
        if (!String(headers?.['content-type'] ?? '').startsWith('application/octet-stream')) return err(415, 'unsupported_media_type', 'send the file as the body with Content-Type: application/octet-stream');
        const plan = find(query.get('install_id'));
        if (!plan) return expired;
        const data = body?.buffer ?? Buffer.alloc(0);
        const hash = createHash('sha256').update(data).digest('hex');
        const wanted = plan.install.unresolved?.find((u) => u.action === 'drop' && u.sha256 === hash);
        if (!wanted) return err(422, 'validation_failed', 'the file is not one this plan is waiting for: its SHA-256 is not the one the recipe recorded');
        db.importDone.push(wanted.file);
        plan.install.unresolved = plan.install.unresolved.filter((u) => u !== wanted);
        const at = ts();
        db.downloads.unshift({ id: `dl-${db.downloads.length + 1}`, state: 'succeeded', kind: 'lora', name: wanted.file, files: [wanted.file], source: 'drop', bytes: data.length, total: data.length, created_at: at, finished_at: at });
        save();
        return [200, { name: wanted.file, sha256: hash }];
      },
    },
  };
}
