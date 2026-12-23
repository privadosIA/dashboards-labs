// The six song generators of the server, simulated: which of them this machine can hold (`GET /api/machine`, the `music.*` verdicts), which have a model on
// disk (`music_engines` of `GET /api/environment`, and the program `audiocpp_cli`), the catalog entries of the three that run on audio.cpp (ACE Music, YuE2 and
// Stable Audio 3) with the licence each asks to accept before it is downloaded, and what a music run refuses for each generator (`422`).
//
// State: `db.musicEngines` = `{ accepted: [licence ids], installed: [entry ids] }`; nothing is installed at the start.
// `MOCK_MACHINE=small` is a card of 8 GB, where ACE Music and HeartMuLa do not fit; `MOCK_AUDIOCPP=missing` is a server without `bin/audiocpp_cli`;
// `MOCK_HOSTED=1` is a server that answers to other hosts, which adds the ACE Music notice once that engine is installed.

const GB = 1024 ** 3;

export const ENGINES = ['ace-step', 'heartmula', 'diffrhythm2', 'ace-music', 'yue2', 'stable-audio'];
/** The generators that run on audio.cpp: one program per song, no container, each with a folder of weights. */
export const AUDIOCPP = ['ace-music', 'yue2', 'stable-audio'];

export const TERMS = {
  'ace-music-v1-flash-community': {
    id: 'ace-music-v1-flash-community',
    name: 'ACE Music v1 Flash Community License Agreement',
    version: '2026-12-08',
    url: 'https://example.invalid/ace-music-licence',
    summary: 'Free also for commercial use under US$500,000 of yearly revenue; offering it to others as a music generation service needs a written licence.',
    commercial: 'conditions',
    policy: 'Its acceptable-use policy bars imitating a real singer without consent, minors, hatred, deception and weapons. Show "ACE Music" linked to https://acemusic.ai.',
    policy_url: 'https://example.invalid/ace-music-policy',
  },
  'yue2-cc-by-nc': {
    id: 'yue2-cc-by-nc',
    name: 'Creative Commons Attribution-NonCommercial 4.0',
    version: '4.0',
    url: 'https://example.invalid/cc-by-nc',
    summary: 'Non-commercial use only; give credit.',
    commercial: 'no',
  },
  'stability-community': {
    id: 'stability-community',
    name: 'Stability AI Community License',
    version: '2024-07-05',
    url: 'https://example.invalid/stability-community',
    summary: 'Free under US$1M of yearly revenue, after registering.',
    commercial: 'conditions',
  },
};

const file = (name) => ({ name, role: 'model', url: `https://example.invalid/${name}` });
const entry = (id, engine, name, size, licence_id, commercial, extra = {}) => ({
  id,
  kind: 'music',
  name,
  description: `A model of the ${engine} generator. Simulated entry.`,
  size_bytes: Math.round(size * GB),
  vram_mb: 8192,
  licence_id,
  commercial,
  files: [file(extra.file)],
  engine,
});

export const ENTRIES = [
  entry('music-ace-music-flash-q8', 'ace-music', 'ACE Music V1 Flash (Q8)', 6.8, 'ace-music-v1-flash-community', 'conditions', { file: 'ace-music-v1-flash-q8_0.gguf' }),
  entry('music-ace-music-flash-q4', 'ace-music', 'ACE Music V1 Flash (Q4)', 4.9, 'ace-music-v1-flash-community', 'conditions', { file: 'ace-music-v1-flash-q4_0.gguf' }),
  { ...entry('music-yue2-3b-q8', 'yue2', 'YuE2-3B (Q8)', 4.5, 'yue2-cc-by-nc', 'no', { file: 'yue2-3b-q8_0.gguf' }), commercial_note: 'Non-commercial only: songs made with it cannot be sold or monetised.' },
  entry('music-stable-audio-3-small-music', 'stable-audio', 'Stable Audio 3 small, music', 1.7, 'stability-community', 'conditions', { file: 'stable-audio-3-small-music-q8_0.gguf' }),
  entry('music-stable-audio-3-small-sfx', 'stable-audio', 'Stable Audio 3 small, sound effects', 1.7, 'stability-community', 'conditions', { file: 'stable-audio-3-small-sfx-q8_0.gguf' }),
  entry('music-stable-audio-3-medium', 'stable-audio', 'Stable Audio 3 medium', 3.6, 'stability-community', 'conditions', { file: 'stable-audio-3-medium-q8_0.gguf' }),
  // the SFT model of ACE-Step, which the parts of a song need; it has no licence to accept
  entry('music-acestep-sft', 'ace-step', 'ACE-Step 1.5 (DiT SFT, maximum quality)', 4.2, null, 'yes', { file: 'acestep-v15-sft-Q8_0.gguf' }),
  // the base model of ACE-Step, the only one that makes a new part alone: changing and adding a part need it
  entry('music-acestep-base', 'ace-step', 'ACE-Step 1.5 (DiT base, to change and add parts)', 5.3, null, 'yes', { file: 'acestep-v15-base-Q8_0.gguf' }),
].map(({ engine: _engine, ...rest }) => rest);

/** The engine each entry belongs to, by its id. */
const engineOfEntry = (id) => AUDIOCPP.find((e) => id.startsWith(`music-${e}-`));

const state = (db) => (db.musicEngines ??= { accepted: [], installed: [] });
const installedFiles = (db, engine) => {
  const out = [];
  for (const e of ENTRIES) if (engineOfEntry(e.id) === engine && state(db).installed.includes(e.id)) out.push(...e.files.map((f) => ({ name: f.name, size_bytes: e.size_bytes })));
  return out;
};
const hasEntry = (db, id) => state(db).installed.includes(id);

/** The catalog with these entries, each as installed and accepted as the state says. */
export const withMusicEngines = (db, catalog) => ({
  ...catalog,
  entries: [...catalog.entries, ...ENTRIES.map((e) => ({ ...e, installed: hasEntry(db, e.id), ...(TERMS[e.licence_id] ? { licence: { ...TERMS[e.licence_id], accepted: state(db).accepted.includes(e.licence_id) } } : {}) }))],
});

/** The environment report with what the audio.cpp generators add: the program, the installed files of each, and the ACE Music notice. */
export function withMusicEnvironment(db, env) {
  const missing = process.env.MOCK_AUDIOCPP === 'missing';
  const binaries = missing ? [...env.binaries, { name: 'audiocpp_cli', required: false, present: false, fix: 'bash scripts/build-audiocpp.sh' }] : [...env.binaries, { name: 'audiocpp_cli', required: false, present: true, path: '/srv/demo/bin/audiocpp_cli' }];
  const music_engines = Object.fromEntries(AUDIOCPP.map((e) => [e, installedFiles(db, e)]));
  const notices = [...(env.notices ?? [])];
  if (process.env.MOCK_HOSTED === '1' && music_engines['ace-music'].length) {
    notices.push('ACE Music is installed and this server answers to other hosts: offering it to others as a music generation service needs its own licence from ACE Music.');
  }
  return { ...env, binaries, music_engines, notices };
}

const says = (es, en) => ({ es, en });
/** One `music.*` row of the capability report. */
const row = (id, title, verdict, need, offered = 7.6) => ({
  id,
  area: 'music',
  title,
  verdict,
  reason:
    verdict === 'no'
      ? says(`necesita ${need} GB de memoria de vídeo y la tarjeta ofrece ${offered} GB`, `needs ${need} GB of video memory and the card offers ${offered} GB`)
      : verdict === 'tight'
        ? says(`necesita ${need} GB de memoria de vídeo; la tarjeta ofrece ${offered} GB y sobra poco`, `needs ${need} GB of video memory; the card has ${offered} GB and little is left`)
        : verdict === 'not-measured'
          ? says('no se ha medido en este equipo', 'not measured on this machine')
          : says(`necesita ${need} GB de memoria de vídeo; la tarjeta ofrece ${offered} GB`, `needs ${need} GB of video memory; the card has ${offered} GB`),
});

/** `GET /api/machine`: the shape of the capability report, with the music area only (the other areas are not this mock's business). */
export function machineReport() {
  const small = process.env.MOCK_MACHINE === 'small';
  const vram = small ? 8 : 12;
  const offered = small ? 7.6 : 11.4;
  const t = (es, en) => ({ es, en });
  return {
    machine: { os: 'linux', arch: 'amd64', ram_mb: 32768, cpu_model: 'Simulated CPU', cores: 16, gpus: [{ vendor: 'nvidia', name: small ? 'NVIDIA GeForce RTX 4070 Laptop GPU (simulada)' : 'NVIDIA GeForce RTX 4070 (simulada)', vram_mb: vram * 1024, backend: 'cuda' }], vulkan: true },
    device: { requested: 'auto', resolved: 'gpu:0', name: small ? 'NVIDIA GeForce RTX 4070 Laptop GPU (simulada)' : 'NVIDIA GeForce RTX 4070 (simulada)' },
    tier: { level: small ? 2 : 3, name: small ? t('Apañao', 'Decent') : t('Majo', 'Nice'), headline: t('Tu equipo es una máquina simulada', 'Your machine is a simulated one'), experimental: false, invite: t('', ''), can: t('', '') },
    areas: [
      {
        id: 'music',
        title: t('Música', 'Music'),
        verdicts: [
          row('music.acestep', t('Música: ACE-Step 1.5', 'Music: ACE-Step 1.5'), small ? 'no' : 'yes', 9, offered),
          row('music.ace-music', t('Música: ACE Music V1 Flash', 'Music: ACE Music V1 Flash'), small ? 'no' : 'yes', 8.1, offered),
          row('music.yue2', t('Música: YuE2-3B', 'Music: YuE2-3B'), small ? 'tight' : 'yes', 4.9, offered),
          row('music.stable-audio', t('Música y sonidos: Stable Audio 3 small', 'Music and sounds: Stable Audio 3 small'), 'yes', 1.7, offered),
          row('music.heartmula-3b', t('Música: HeartMuLa 3B', 'Music: HeartMuLa 3B'), small ? 'no' : 'not-measured', 8, offered),
          row('music.diffrhythm2', t('Música: DiffRhythm2', 'Music: DiffRhythm2'), 'yes', 5.6, offered),
        ],
      },
    ],
  };
}

const refusal = (licence) =>
  `the licence "${licence.id}" (${licence.name}, version ${licence.version}, ${licence.url}) has to be accepted before the download.` +
  `${licence.policy ? ` Acceptable-use policy: ${licence.policy}` : ''} Send accept_licence "${licence.id}" after the person agreed.`;

/** `POST /api/downloads` and the acceptance of these entries; any other goes on to `next`. */
export function musicEngineHandlers({ db, save, ts, next, keys }) {
  return {
    handlers: {
      'POST /api/downloads': (ctx) => {
        const found = ENTRIES.find((e) => e.id === ctx.body?.id);
        if (!found && !ctx.body?.id && (ctx.body?.url !== undefined || ctx.body?.repo !== undefined)) {
          const problem = customProblem(ctx.body, keys ?? {});
          if (problem) return [422, { error: { code: 'unprocessable', message: problem } }];
          const name = ctx.body.name || baseName(ctx.body.url ?? ctx.body.file);
          const download = { id: `dl-${db.downloads.length + 1}`, state: 'running', kind: ctx.body.kind ?? 'music', name, files: [name], source: ctx.body.url ?? `hf:${ctx.body.repo}/${ctx.body.file}`, bytes: 0, total: 60 * 1024 * 1024, created_at: ts(), custom_started: Date.now() };
          db.downloads.unshift(download);
          save();
          return [202, { download }];
        }
        if (!found) return next['POST /api/downloads'](ctx);
        const licence = TERMS[found.licence_id] ?? { id: '' };
        if (licence.id && !state(db).accepted.includes(licence.id) && ctx.body.accept_licence !== licence.id) {
          return [400, { error: { code: 'invalid_request', message: refusal(licence), reason: 'licence_acceptance_required' } }];
        }
        if (licence.id && !state(db).accepted.includes(licence.id)) state(db).accepted.push(licence.id);
        if (!state(db).installed.includes(found.id)) state(db).installed.push(found.id);
        const at = ts();
        const download = { id: `dl-${db.downloads.length + 1}`, state: 'succeeded', kind: 'music', name: found.name, files: found.files.map((f) => f.name), source: `catalog:${found.id}`, bytes: found.size_bytes, total: found.size_bytes, created_at: at, finished_at: at };
        db.downloads.unshift(download);
        save();
        return [202, { download }];
      },
      'POST /api/downloads/{id}/cancel': ({ params }) => {
        advanceDownloads(db);
        const download = db.downloads.find((d) => d.id === params.id);
        if (!download) return [404, { error: { code: 'not_found', message: `no download "${params.id}"` } }];
        if (download.state === 'queued' || download.state === 'running') {
          download.state = 'cancelled';
          download.finished_at = ts();
          save();
        }
        return [200, { download }];
      },
      'DELETE /api/assets/{kind}/{name}': ({ params }) => {
        if (!['model', 'voice', 'lora', 'video', 'music', 'adapter'].includes(params.kind)) return [404, { error: { code: 'not_found', message: `no file type "${params.kind}"` } }];
        customState(db).removed.push(`${params.kind}/${params.name}`);
        save();
        return [204, null];
      },
      'GET /api/civitai/resolve': ({ query }) => {
        const ref = query.get('ref') ?? '';
        let host = '';
        try {
          host = new URL(ref).hostname;
        } catch {
          return [400, { error: { code: 'invalid_request', message: 'ref: the address of a model on Civitai' } }];
        }
        if (host !== 'civitai.com' && !host.endsWith('.civitai.com')) return [400, { error: { code: 'invalid_request', message: 'ref: not a Civitai address' } }];
        const id = (/models\/(\d+)/.exec(ref) ?? [])[1];
        if (!id || id === '404') return [404, { error: { code: 'not_found', message: 'Civitai has no such model' } }];
        return [200, { model: { id: Number(id), name: 'Warm studio drums', type: 'LORA', base_model: 'ACE-Step 1.5' }, version: { id: 7000 + Number(id), name: 'v1.0' }, files: [{ id: 91, name: 'warm-studio-drums.safetensors', type: 'LoRA', format: 'SafeTensor', fp: 'fp16', size_bytes: 80 * 1024 * 1024, download_url: `https://civitai.com/api/download/models/${7000 + Number(id)}` }] }];
      },
      'POST /api/licences/{id}/accept': (ctx) => {
        const licence = TERMS[ctx.params.id];
        if (!licence) return next['POST /api/licences/{id}/accept'](ctx);
        if (ctx.body?.accept_licence !== licence.id) return [400, { error: { code: 'invalid_request', message: refusal(licence), reason: 'licence_acceptance_required' } }];
        if (!state(db).accepted.includes(licence.id)) state(db).accepted.push(licence.id);
        save();
        return [200, { licence: { id: licence.id, accepted: true } }];
      },
    },
  };
}

// ---- downloads of a file by address (a URL, a Hugging Face file or a Civitai file), the installed files they leave, and their deletion
const CUSTOM_MS = 2500;
const KIND_DIR = { music: 'models/music', adapter: 'models/music/adapters', heartmula: 'models/heartmula', diffrhythm2: 'models/diffrhythm2', transcription: 'models/whisper' };
const customState = (db) => (db.customModels ??= { added: [], removed: [] });
const baseName = (v) => decodeURIComponent(String(v).split('?')[0].split('/').pop() || 'model.gguf');

/** A download by address advances with the clock: it is running for a moment, then it has made its file. */
export function advanceDownloads(db, now = Date.now()) {
  for (const d of db.downloads) {
    if (d.custom_started === undefined || d.state !== 'running') continue;
    const fraction = Math.min(1, (now - d.custom_started) / CUSTOM_MS);
    d.bytes = Math.round(d.total * fraction);
    if (fraction >= 1) {
      d.state = 'succeeded';
      d.finished_at = new Date(now).toISOString();
      customState(db).added.push({ kind: d.kind, name: d.files[0], size: d.total });
    }
  }
}

/** The installed files of the fixture, with the ones a download by address brought and without the ones that were deleted. */
export function withCustomAssets(db, assets) {
  const { added, removed } = customState(db);
  const kinds = assets.kinds.map((k) => ({ ...k, assets: [...k.assets, ...added.filter((a) => a.kind === k.kind).map(({ name, size }) => ({ name, size }))].filter((a) => !removed.includes(`${k.kind}/${a.name}`)) }));
  for (const [kind, dir] of Object.entries(KIND_DIR)) {
    if (kinds.some((k) => k.kind === kind)) continue;
    kinds.push({ kind, dir, extensions: ['.gguf', '.safetensors'], assets: added.filter((a) => a.kind === kind).map(({ name, size }) => ({ name, size })).filter((a) => !removed.includes(`${kind}/${a.name}`)) });
  }
  return { ...assets, kinds };
}

const HOSTS = ['huggingface.co', 'hf.co', 'civitai.com', 'github.com'];
/** What a download by address is refused for (a host the server does not download from, a kind it does not keep, a Civitai address with no key or name), or null. */
const customProblem = (body, keys) => {
  if (body.kind !== undefined && !KIND_DIR[body.kind]) return `kind: not a kind of file kept here (${Object.keys(KIND_DIR).join(', ')})`;
  if (body.url !== undefined) {
    let host;
    try {
      host = new URL(body.url).hostname.toLowerCase();
    } catch {
      return 'url: not an address';
    }
    if (!HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) return `url: ${host} is not a host files are downloaded from`;
    const civitai = host === 'civitai.com' || host.endsWith('.civitai.com');
    if (civitai && !keys.civitai) return 'a Civitai download needs the Civitai key: save it first';
    if (civitai && !body.name) return 'name: Civitai addresses carry no file name, give one';
    return null;
  }
  return typeof body.repo === 'string' && /^[\w.-]+\/[\w.-]+$/.test(body.repo) && typeof body.file === 'string' && body.file ? null : 'repo and file: the Hugging Face repository (owner/name) and the file in it';
};

const MAX_SECONDS = { 'ace-music': 600, 'stable-audio': 380 };

/**
 * What a music run is refused for (`422`, the message naming the field), or null: a generator the server does not have, one with no model or no program,
 * and what a track asks that its generator does not do (a cover or a reference, a song without words from YuE2, a length past the engine's).
 */
export function musicRunProblem(db, config) {
  if (config?.output?.mode !== 'music') return null;
  const generator = config.defaults?.music?.generator ?? 'ace-step';
  if (!ENGINES.includes(generator)) return `defaults.music.generator: "${generator}" is not one of ${ENGINES.join(', ')}`;
  if (!AUDIOCPP.includes(generator)) return null;
  if (process.env.MOCK_AUDIOCPP === 'missing') return `defaults.music.generator: ${generator} needs bin/audiocpp_cli, which is not built`;
  if (!installedFiles(db, generator).length) return `defaults.music.generator: ${generator} has no model in models/music/${generator}`;
  const tracks = config.tracks ?? [];
  for (const [i, track] of tracks.entries()) {
    const at = `tracks[${i}]`;
    // the tracks of the parts of a song are made by ACE-Step whatever engine made the song
    if (track?.parts_of !== undefined) continue;
    for (const key of ['reference', 'cover', 'continue']) if (track?.[key] !== undefined) return `${at}.${key}: ${generator} does not make covers, continuations or songs from a reference`;
    if (track?.task !== undefined && !(generator === 'stable-audio' && track.task === 'repaint')) return `${at}.task: ${generator} does not do "${track.task}"${generator === 'stable-audio' ? ' (only repaint)' : ''}`;
    if (generator === 'yue2' && (track?.instrumental === true || !String(track?.lyrics ?? '').trim())) return `${at}.lyrics: yue2 makes no instrumentals: write the lyrics in sections`;
    const seconds = track?.duration_seconds;
    if (typeof seconds === 'number') {
      if (generator === 'stable-audio') {
        const medium = hasEntry(db, 'music-stable-audio-3-medium');
        if (seconds > (medium ? MAX_SECONDS['stable-audio'] : 120)) return `${at}.duration_seconds: ${medium ? '380' : '120'} s at most for stable-audio${medium ? '' : ' (install the medium model for up to 380)'}`;
      } else if (generator === 'ace-music' && seconds > MAX_SECONDS['ace-music']) return `${at}.duration_seconds: 600 s at most for ace-music`;
    }
  }
  return null;
}
