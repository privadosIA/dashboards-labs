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
//   named        (the plan of an API-format ComfyUI workflow) a checkpoint and a LoRA that the file only names: unresolved, `action: drop`, no address and no hash. The person can give each an
//                address (`POST /api/import/plan`, `urls` in the install) or the file by its name (`POST /api/import/drop?name=`)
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
export const ALLOWED_HOSTS = ['huggingface.co', 'hf.co', 'civitai.com', 'github.com'];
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
/** What an API-format ComfyUI workflow names and nothing more: no address, no hash. */
const NAMED = [
  { file: 'ltx-2.3-22b-distilled-fp8.safetensors', role: 'checkpoint', reason: 'it is not in the catalog and the file records no address: give an address or the file', action: 'drop' },
  { file: 'ltx-2.3-22b-distilled-lora-384-1.1.safetensors', role: 'lora', reason: 'it is not in the catalog and the file records no address: give an address or the file', action: 'drop' },
];
const unresolved = [
  { file: 'private-style.safetensors', role: 'lora', sha256: DROP_SHA, reason: 'it is not in the catalog and has no address: give the file', action: 'drop' },
  { file: 'old-style.ckpt', role: 'lora', reason: 'a pickled file (.ckpt, .pt) is never installed', action: 'none' },
];

const HF_HOSTS = ['huggingface.co', 'hf.co'];

/** A file outside the catalog the way the server lists it: its host decides the licence (`hf:<owner/repo>` read from its page, or `outside:<host>`) and whether its hash comes from the host. */
function outsideEntry(m, role) {
  const url = new URL(m.url);
  const hf = HF_HOSTS.includes(url.hostname);
  const repo = hf ? url.pathname.split('/').slice(1, 3).join('/') : '';
  const permissive = hf && m.name.startsWith('open-');
  const licence = permissive ? undefined : hf ? `hf:${repo}` : `outside:${url.hostname}`;
  const item = {
    kind: 'model', action: 'install', id: '', name: m.name, size: 600 * MB, files: [{ name: m.name, url: m.url }], outside: true, host: url.hostname, ...(hf ? { hash_from_host: true } : { unverified: true }), role, for: [],
    ...(permissive ? { licence_name: 'Apache-2.0', licence_url: `https://huggingface.co/${repo}` } : hf ? { licence_name: 'Other (custom terms)', licence_url: `https://huggingface.co/${repo}` } : {}),
    ...(licence ? { licence } : {}),
    ...(hf && m.name.includes('gated') ? { token: 'huggingface' } : {}),
  };
  const terms = !licence ? null : hf ? { id: licence, name: 'Other (custom terms)', url: `https://huggingface.co/${repo}`, summary: 'The model page names its own terms: read them before accepting', commercial: 'unknown' } : { id: licence, name: licence, commercial: 'unknown' };
  return { item, licence, terms };
}

/** The licences (with the items that ask for them) and the keys a list of outside items needs, added to what is already there. */
function addDecisions(items, entries, licences = [], tokens = []) {
  const byId = new Map(licences.map((l) => [l.id, { ...l, items: [...l.items] }]));
  const keys = new Set(tokens);
  entries.forEach(({ item, licence, terms }) => {
    if (licence) {
      const known = byId.get(licence) ?? { id: licence, items: [], terms };
      known.items.push(item.name);
      byId.set(licence, known);
    }
    if (item.token) keys.add(item.token);
  });
  return { licences: [...byId.values()], tokens: [...keys], disk_bytes: items.reduce((n, i) => n + i.size, 0) };
}

/** The plan of the models an editor-format workflow names, the way the server makes it (licence read per model). */
export function workflowPlan(models, roleOf) {
  const entries = models.map((m) => outsideEntry(m, roleOf(m.directory)));
  const list = entries.map((e) => e.item);
  return { install: list, present, ...addDecisions(list, entries), unresolved: [], free_bytes: 120 * GB, fits: true, verdict: 'yes' };
}

/** The address a person typed, as the server follows it: a Hugging Face page of a file (`/blob/`) is the file (`/resolve/`). */
export function followedAddress(address) {
  const url = new URL(address);
  if (HF_HOSTS.includes(url.hostname)) url.pathname = url.pathname.replace('/blob/', '/resolve/');
  return url.toString();
}

const hostAllowed = (host, extra) => [...ALLOWED_HOSTS, ...extra].some((h) => host === h || host.endsWith(`.${h}`));

/**
 * The 400 of a `urls` map the plan cannot take: not an object of texts; a file already on this server (downloaded or dropped: its address cannot be changed or taken back); a name the original
 * plan does not know (neither waiting for an address nor given one); or an address that is not http(s). An empty address takes one back and is only checked for the name. Null when it is fine.
 */
export function checkUrls(plan, urls, importDone = []) {
  if (urls === null || typeof urls !== 'object' || Array.isArray(urls)) return err(400, 'invalid_request', 'urls: an object {"<file name>": "<address>"}');
  for (const [name, address] of Object.entries(urls)) {
    if (importDone.includes(name)) return err(400, 'invalid_request', `${name} is already on this server (downloaded or given): delete it first to change its address`);
    if (!plan.base.unresolved?.some((u) => u.action === 'drop' && u.file === name)) return err(400, 'invalid_request', `urls: the plan does not know "${name}"`);
    if (address === '') continue;
    let url;
    try {
      url = new URL(String(address));
    } catch {
      return err(400, 'invalid_request', `the address of "${name}": it is not a web address (https://…)`);
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return err(400, 'invalid_request', `the address of "${name}": it is not a web address (https://…)`);
  }
  return null;
}

/** The plan once the addresses are given: each one on an allowed host moves from `unresolved` to `install` as an outside file, the others stay and are told in `skipped`. Nothing is downloaded.
 *  It starts from the original plan with every address given (`urls`), so an address that is left out of the map is taken back. */
export function withUrls(base, urls, extraHosts) {
  const skipped = [];
  const entries = [];
  const moved = new Set();
  for (const [name, address] of Object.entries(urls)) {
    const entry = base.unresolved.find((u) => u.file === name);
    const followed = new URL(followedAddress(address));
    if (!hostAllowed(followed.hostname, extraHosts)) {
      skipped.push({ item: name, reason: `${followed.hostname} is not a host files are downloaded from (huggingface.co, hf.co, civitai.com, github.com and the ones added in the settings)` });
      continue;
    }
    entries.push({ ...outsideEntry({ name, url: followed.toString() }, entry.role), typed: address });
    moved.add(name);
  }
  const install = [...base.install, ...entries.map((e) => e.item)];
  const plan = { ...base, install, unresolved: base.unresolved.filter((u) => !moved.has(u.file)), ...addDecisions(install, entries, base.licences, base.tokens) };
  return { plan, skipped, typed: Object.fromEntries(entries.map((e) => [e.item.name, e.typed])) };
}

/** Whether a body is a whole model file: a `.safetensors` (length, JSON header, every tensor inside the file) or a `.gguf` (magic and version). */
export function wholeModelFile(data, name) {
  if (/\.gguf$/i.test(name)) return data.length >= 8 && data.subarray(0, 4).toString('latin1') === 'GGUF' && [1, 2, 3].includes(data.readUInt32LE(4));
  if (!/\.safetensors$/i.test(name) || data.length < 8) return false;
  const length = Number(data.readBigUInt64LE(0));
  if (length < 2 || 8 + length > data.length) return false;
  let header;
  try {
    header = JSON.parse(data.subarray(8, 8 + length).toString('utf8'));
  } catch {
    return false;
  }
  let end = 0;
  for (const [key, tensor] of Object.entries(header)) {
    if (key === '__metadata__') continue;
    const at = tensor?.data_offsets;
    if (!Array.isArray(at) || at.length !== 2 || !(at[0] >= 0 && at[0] <= at[1])) return false;
    end = Math.max(end, at[1]);
  }
  return 8 + length + end <= data.length;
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
    case 'named':
      return { install: [], present, unresolved: NAMED, disk_bytes: 0, free_bytes: 120 * GB, fits: true, verdict: 'yes' };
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
    plans.set(install_id, { install, base: install, urls: {}, kase, at: Date.now(), typed: {} });
    return { install_id, install };
  };
  const find = (id) => {
    const plan = plans.get(String(id ?? ''));
    if (plan && Date.now() - plan.at > ttl) plans.delete(id);
    return plans.get(String(id ?? '')) ?? null;
  };
  const expired = err(404, 'not_found', 'the plan does not exist or has expired (it lasts an hour): open the file again');

  const extraHosts = () => (Array.isArray(db.settings?.import_hosts) ? db.settings.import_hosts : []);
  /**
   * Makes the plan again from the original, with the addresses given before changed by this call (an empty address takes one back); the plan keeps the ones it accepted under its id.
   * What it did not accept is in `skipped`, and only for the names of this call.
   */
  const remake = (plan, urls) => {
    const next = { ...plan.urls };
    for (const [name, address] of Object.entries(urls)) {
      if (address === '') delete next[name];
      else next[name] = address;
    }
    const made = withUrls(plan.base, next, extraHosts());
    plan.install = made.plan;
    plan.typed = made.typed;
    plan.urls = Object.fromEntries(Object.entries(next).filter(([name]) => name in made.typed));
    return made.skipped.filter((s) => s.item in urls);
  };

  return {
    planFor,
    handlers: {
      'POST /api/import/plan': ({ body }) => {
        if (!body || typeof body.install_id !== 'string' || !body.install_id) return err(400, 'invalid_request', 'install_id: the plan of an opened file');
        const plan = find(body.install_id);
        if (!plan) return expired;
        const refused = checkUrls(plan, body.urls ?? {}, db.importDone);
        if (refused) return refused;
        const skipped = remake(plan, body.urls ?? {});
        return [200, { install: plan.install, install_id: body.install_id, skipped }];
      },

      'POST /api/import/install': ({ body }) => {
        if (!body || typeof body.install_id !== 'string' || !body.install_id) return err(400, 'invalid_request', 'install_id: the plan of an opened file');
        for (const key of ['accept_licences', 'confirm_urls']) {
          if (body[key] !== undefined && (!Array.isArray(body[key]) || body[key].some((x) => typeof x !== 'string'))) return err(400, 'invalid_request', `${key}: a list of texts`);
        }
        const plan = find(body.install_id);
        if (!plan) return expired;
        let skipped = [];
        if (body.urls !== undefined) {
          const refused = checkUrls(plan, body.urls, db.importDone);
          if (refused) return refused;
          skipped = remake(plan, body.urls);
        }
        const accepted = new Set(body.accept_licences ?? []);
        const confirmed = new Set(body.confirm_urls ?? []);
        const downloads = [];
        for (const item of plan.install.install) {
          if (item.kind === 'component') {
            skipped.push({ item: item.name, reason: 'a program is not installed here: install it from the Environment page' });
          } else if (item.licence && !accepted.has(item.licence)) {
            skipped.push({ item: item.name, reason: `its licence (${item.licence}) was not accepted` });
          } else if (item.outside && !(item.files ?? []).every((f) => confirmed.has(f.url) || confirmed.has(plan.typed[item.name]))) {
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
        const name = query.get('name');
        const hash = createHash('sha256').update(data).digest('hex');
        let wanted;
        if (name) {
          wanted = plan.install.unresolved?.find((u) => u.action === 'drop' && u.file === name);
          if (!wanted) return err(422, 'validation_failed', `the plan is not waiting for a file named "${name}"`);
          if (wanted.sha256) return err(422, 'validation_failed', `the recipe recorded the hash of "${name}": send the file without name`);
          if (!wholeModelFile(data, name)) return err(422, 'validation_failed', `"${name}" is not a whole .safetensors (header and every tensor inside the file) or .gguf file`);
        } else {
          wanted = plan.install.unresolved?.find((u) => u.action === 'drop' && u.sha256 === hash);
          if (!wanted) return err(422, 'validation_failed', 'the file is not one this plan is waiting for: its SHA-256 is not the one the recipe recorded');
        }
        db.importDone.push(wanted.file);
        plan.install.unresolved = plan.install.unresolved.filter((u) => u !== wanted);
        plan.base = { ...plan.base, unresolved: plan.base.unresolved.filter((u) => u.file !== wanted.file) };
        const at = ts();
        db.downloads.unshift({ id: `dl-${db.downloads.length + 1}`, state: 'succeeded', kind: wanted.role === 'lora' ? 'lora' : 'model', name: wanted.file, files: [wanted.file], source: 'drop', bytes: data.length, total: data.length, created_at: at, finished_at: at });
        save();
        return [200, { name: wanted.file, sha256: hash, ...(name ? { unverified: true } : {}) }];
      },
    },
  };
}
