// Realistic answers for the endpoints whose shape is free-form in openapi.yaml (the schema gives no fields to
// generate from) and that the dashboard reads field by field. Sizes are in bytes; nothing here is a real file.
import { pictureWarnings } from './import-pictures.mjs';
import { descriptionProblems, isSceneName } from './blender-descriptions.mjs';

/** The length a 3D scene of an imported dataset is checked against (the mock has no real scene length). */
const SCENE_SECONDS = 5;
const GB = 1024 ** 3;
const MB = 1024 ** 2;

export const SEED_VIDEO = `project: demo
output:
  mode: video
  file: out/demo.mp4
defaults:
  model: models/v1-5-pruned-emaonly.safetensors
  voice: voices/es_ES-davefx-medium.onnx
  resolution: 1280x720
  sampler: euler
  steps: 20
  fps: 30
scenes:
  - id: intro
    prompt: Un faro al amanecer, niebla suave, luz cinematográfica
    tts_text: Bienvenidos al faro.
    seed: 42
    motion:
      type: zoom_in
      intensity: 0.5
  - id: mar
    prompt: Olas rompiendo contra las rocas, atardecer
    tts_text: El mar nunca descansa.
    seed: 7
`;

export const SEED_MUSIC = `project: demo-musica
output:
  mode: music
tracks:
  - id: tema1
    prompt: Synthpop de los 80, sintetizadores brillantes y caja de ritmos
    lyrics: |
      [Verse]
      Luces en la ciudad
      [Chorus]
      Bailamos hasta el final
    vocal_language: es
    duration_seconds: 90
    bpm: 118
    variants: 2
`;

export const SEED_MODELS = `project: demo-modelos
output:
  mode: models3d
defaults:
  model: models/Juggernaut-XL_v9_RunDiffusionPhoto_v2.safetensors
  sampler: euler
  steps: 30
  models3d: { engine: triposr, detail: normal }
models:
  - id: patin
    prompt: a retro roller skate, glossy pink
  - id: copa
    prompt: a golden trophy
    variants: 2
    seed: 7
`;

const asset = (name, size) => ({ name, size: Math.round(size) });

// A server with a models directory: where the models are installed and what is left on that disk.
const modelsDir = () => ({
  dir: '/srv/demo/models',
  available: true,
  linked: true,
  disk: { free_bytes: 310 * GB, total_bytes: 954 * GB, warn_below_bytes: 20 * GB, low: false },
});

export const environment = () => ({
  content_mode: 'all',
  edition: 'public',
  ollama: { host: 'http://127.0.0.1:11434', source: 'default', remote: false },
  binaries: [
    { name: 'sd', required: true, present: true, path: '/usr/local/bin/sd', version: 'master-949' },
    { name: 'piper', required: true, present: true, path: '/usr/local/bin/piper', version: '1.2.0' },
    { name: 'ffmpeg', required: true, present: true, path: '/usr/bin/ffmpeg', version: '7.1' },
    { name: 'ffprobe', required: true, present: true, path: '/usr/bin/ffprobe', version: '7.1' },
    { name: 'ace-synth', required: false, present: true, path: '/usr/local/bin/ace-synth' },
    { name: 'yt-dlp', required: false, present: false, fix: 'bash scripts/get-ytdlp.sh' },
    // `MOCK_WHISPER=1` is a machine that can read lyrics (whisper-cli and a model): the dialogs then offer *Transcribe*; without it they say what is missing.
    process.env.MOCK_WHISPER === '1' ? { name: 'whisper-cli', required: false, present: true, path: '/usr/local/bin/whisper-cli' } : { name: 'whisper-cli', required: false, present: false, fix: 'bash scripts/get-whisper.sh' },
    // `MOCK_BLENDER=missing` is a machine without Blender: the dashboards then show nothing 3D. `MOCK_BLENDER=broken` has it on the disk and it does not start (libraries missing).
    process.env.MOCK_BLENDER === 'missing'
      ? { name: 'blender', required: false, present: false }
      : process.env.MOCK_BLENDER === 'broken'
        ? { name: 'blender', required: false, present: false, broken: true, path: '/usr/bin/blender', problem: 'blender: error while loading shared libraries: libSM.so.6: cannot open shared object file', libs: ['libSM.so.6', 'libICE.so.6'], packages: ['libsm6', 'libice6'], install_command: 'sudo apt install libsm6 libice6' }
        : { name: 'blender', required: false, present: true, path: '/usr/bin/blender', version: '4.2.3', devices: ['OPTIX NVIDIA GeForce RTX 4070'] },
  ],
  models: [asset('v1-5-pruned-emaonly.safetensors', 4 * GB), asset('juggernautXL_v9.safetensors', 6.6 * GB)],
  retouch: [],
  gestures: [],
  voices: [asset('es_ES-davefx-medium.onnx', 63 * MB), asset('en_US-lessac-medium.onnx', 63 * MB)],
  loras: [asset('detail-tweaker.safetensors', 150 * MB)],
  music: [asset('acestep-v15-turbo-Q8_0.gguf', 3.5 * GB)],
  music_adapters: [],
  // the installed files of each audio.cpp music generator (the contract requires the key; nothing is installed in the mock)
  music_engines: { 'ace-music': [], yue2: [], 'stable-audio': [] },
  // `MOCK_GPUS=2` adds a second card, so the plan of a run has something to share.
  gpus:
    process.env.MOCK_GPUS === '2'
      ? [
          { index: 0, name: 'NVIDIA GeForce RTX 4070 (simulada)', free_vram_mb: 11000, total_vram_mb: 12288, speed_factor: 1.34, speed_samples: 4 },
          { index: 1, name: 'NVIDIA GeForce RTX 5060 Ti (simulada)', free_vram_mb: 15500, total_vram_mb: 16311, speed_factor: 0.96, speed_samples: 4 },
        ]
      : [{ index: 0, name: 'NVIDIA GeForce RTX 4070 (simulada)', free_vram_mb: 11000, total_vram_mb: 12288, speed_factor: 1, speed_samples: 4 }],
  tokens: { huggingface: false, civitai: false },
  token_sources: {},
  disk: { free_bytes: 420 * GB, total_bytes: 1000 * GB, warn_below_bytes: 10 * GB, low: false },
  models_dir: modelsDir(),
  ram: { total_bytes: 32 * GB, available_bytes: 21 * GB },
  transcription: process.env.MOCK_WHISPER === '1' ? [asset('ggml-small.bin', 465 * MB)] : [],
  separation: [],
  dictation: { available: false, reason: 'simulado: sin Whisper' },
  // An install made by `veritmo setup`, seen from another machine: the card shows the command (the server refuses to open the page, as it does for a request that is not local).
  install: { managed: true, dir: '/home/me/Veritmo', command: "veritmo setup --dir '/home/me/Veritmo'", can_open: false },
});

export const settings = () => ({
  ollama: { host: 'http://127.0.0.1:11434', source: 'default', remote: false, saved: '' },
  heartmula: { saved: '', token_set: false, remote: false, consented: false, source: 'default', backend: 'dotnet', backend_source: 'default' },
  diffrhythm2: { saved: '', token_set: false, remote: false, consented: false, source: 'default', backend: 'dotnet', backend_source: 'default' },
  remote: { max_calls: 20 },
  browser: { saved: '', found: false },
  motion_model: { saved: '', default: 'gemma4:26b' },
  shot_prompt_model: { saved: '', default: 'gemma4:26b', preferred: true },
  model3d: { backend: 'dotnet', backend_source: 'default' },
  music_motion: { review_drafts: false },
  metadata: { level: 'full', source: 'default' },
});

export const engines = () => ({
  engines: {
    heartmula: { available: false, reason: 'not_installed', detail: 'simulado' },
    diffrhythm2: { available: false, reason: 'not_installed', detail: 'simulado' },
    ace: { available: true, mode: 'local' },
  },
});

const task = (name) => ({ provider: 'ollama', name: 'Ollama', remote: false, consented: true, model: name });
export const routing = () => ({
  routing: {
    assistant: task('gemma4:26b'),
    describe_image: task('gemma4:26b'),
    describe_video: task('gemma4:26b'),
    quality: task('gemma4:26b'),
    motion_graphics: task('gemma4:26b'),
    shot_prompt: task(''),
  },
  max_calls: 20,
});

export const availability = () => {
  const ok = { available: true, provider: { id: 'ollama', name: 'Ollama', type: 'ollama' } };
  return { tasks: { assistant: ok, describe_image: ok, describe_video: ok, quality: ok, motion_graphics: ok, shot_prompt: ok } };
};

export const providers = () => ({
  providers: [
    { id: 'ollama', name: 'Ollama', type: 'ollama', base_url: 'http://127.0.0.1:11434', text_model: '', vision_model: '', builtin: true, remote: false, key_set: false, lists_models: true },
  ],
});

export const assets = () => {
  const e = environment();
  const kind = (k, dir, extensions, list) => ({ kind: k, dir, extensions, assets: list });
  return {
    kinds: [
      kind('model', 'models', ['.safetensors', '.gguf'], e.models),
      kind('voice', 'voices', ['.onnx'], e.voices),
      kind('lora', 'models/loras', ['.safetensors'], e.loras),
      kind('music', 'models/music', ['.gguf'], e.music),
    ],
  };
};

export const catalog = () => ({
  entries: [
    { id: 'sd15', kind: 'model', name: 'Stable Diffusion 1.5', description: 'Modelo base, ligero. Entrada de ejemplo del simulado.', starter: true, size_bytes: 4 * GB, vram_mb: 4096, files: [{ name: 'v1-5-pruned-emaonly.safetensors', url: 'https://example.invalid/sd15' }], installed: true },
    { id: 'juggernaut', kind: 'model', name: 'Juggernaut XL', description: 'Fotorrealista. Entrada de ejemplo del simulado.', size_bytes: Math.round(6.6 * GB), vram_mb: 8192, files: [{ name: 'juggernautXL_v9.safetensors', url: 'https://example.invalid/jug' }], installed: true },
    { id: 'lessac', kind: 'voice', name: 'Voz inglesa (lessac)', description: 'Voz de Piper.', size_bytes: 63 * MB, files: [{ name: 'en_US-lessac-medium.onnx', url: 'https://example.invalid/lessac' }], installed: true },
    { id: 'wan5b', kind: 'video', name: 'Wan 2.2 5B', description: 'Animación de vídeo. Aún no instalado en el simulado.', size_bytes: 9 * GB, vram_mb: 10240, files: [{ name: 'wan2.2_5b.gguf', role: 'model', url: 'https://example.invalid/wan' }], installed: false },
  ],
});

export const storage = (projects, clientOf = () => 'embedded') => ({
  projects: projects.map((id) => ({ id, client: clientOf(id), total_bytes: 12 * MB })),
  disk: environment().disk,
  // A server with a media directory: where the projects live and what is left on that disk.
  media: {
    dir: '/srv/demo/media',
    disk: { free_bytes: 620 * GB, total_bytes: 954 * GB, warn_below_bytes: 20 * GB, low: false },
    projects: projects.map((id) => ({ id, folder: `/srv/demo/media/${id}` })),
  },
  models: modelsDir(),
});

export const projectStorage = () => ({ parts: [], total_bytes: 0 });

// Songs of the library (the exported songs of the music projects). The first has two versions, one of them instrumental.
const LYRICS = '[Verse]\nWalking through the quiet town\nLights are coming down\n\n[Chorus]\nHold on to the morning\nNever let it go\n\n[Verse]\nSomething in the water\nSomething in the glow';
const song = (project, variant, title, extra = {}) => ({
  key: `${project}/track-1/${variant + 7}`,
  project,
  track_id: 'track-1',
  variant,
  seed: variant + 7,
  title,
  caption: 'dream pop, soft, female vocal',
  lyrics: LYRICS,
  instrumental: false,
  bpm: 96,
  keyscale: 'C major',
  vocal_language: 'en',
  audio_seconds: 48,
  file: `out/${project}/track-1${variant ? `_v${variant}` : ''}.mp3`,
  favorite: false,
  generator: 'ace-step',
  generated_at: '2026-11-04T10:00:00Z',
  ...extra,
});
export const LIBRARY_SONGS = [
  song('demo-musica', 0, 'Quiet Town'),
  song('demo-musica', 1, 'Quiet Town (instrumental)', { instrumental: true, lyrics: '', audio_seconds: 52 }),
  song('morning-light', 0, 'Morning Light', { bpm: 120, audio_seconds: 36 }),
];
export const library = (ok = () => true, clientOf = () => 'embedded') => ({
  ratings: {},
  playlists: [],
  // GET /api/library lists the songs without their generator and their stars (those come in `ratings`, and from GET /api/library/songs)
  songs: LIBRARY_SONGS.filter((s) => ok(s.project)).map(({ generator, ...s }) => ({ ...s, client: clientOf(s.project) })),
});

export const stats = (runs) => {
  const done = runs.filter((r) => !['queued', 'running'].includes(r.state));
  const sec = (r) => (r.started_at && r.finished_at ? Math.max(1, Math.round((Date.parse(r.finished_at) - Date.parse(r.started_at)) / 1000)) : 0);
  const point = (r) => ({ id: r.id, project: r.project, state: r.state, created_at: r.created_at, seconds: sec(r), result_available: true, mode: r.mode });
  const byState = {};
  for (const r of done) byState[r.state] = (byState[r.state] ?? 0) + 1;
  const total = done.reduce((a, r) => a + sec(r), 0);
  const ok = byState.succeeded ?? 0;
  const projects = [...new Set(done.map((r) => r.project))];
  const now = new Date();
  return {
    period: { since: new Date(now - 30 * 864e5).toISOString(), until: now.toISOString() },
    totals: { runs: done.length, by_state: byState, success_rate: done.length ? ok / done.length : undefined, total_seconds: total },
    duration: { runs: done.length, mean_seconds: done.length ? total / done.length : undefined, total_seconds: total },
    by_day: done.length ? [{ date: now.toISOString().slice(0, 10), succeeded: ok, failed: done.length - ok, other: 0, seconds: total }] : [],
    phases: [],
    cache: { executed: done.length, reused: 0 },
    by_project: projects.map((p) => {
      const rs = done.filter((r) => r.project === p);
      return { name: p, runs: rs.length, seconds: rs.reduce((a, r) => a + sec(r), 0) };
    }),
    by_gpu: [],
    by_mode: [],
    // Who asked: the name a dashboard gave itself, `unknown` (an API request without one) or `embedded` (a project).
    by_client: Object.entries(
      done.reduce((acc, r) => {
        const name = r.client || (/^api-(gen|edit)-/.test(r.project) ? 'unknown' : 'embedded');
        (acc[name] ??= []).push(r);
        return acc;
      }, {}),
    ).map(([name, rs]) => ({ name, runs: rs.length, seconds: rs.reduce((a, r) => a + sec(r), 0) })),
    run_durations: done.map(point),
    slowest: done.map(point).sort((a, b) => b.seconds - a.seconds).slice(0, 5),
  };
};

export const runResources = () => ({
  interval_ms: 1000,
  truncated: false,
  gpus: [{ index: 0, total_mb: 12288, samples: [{ t_ms: 0, used_mb: 1200, util_pct: 5 }, { t_ms: 1000, used_mb: 7400, util_pct: 88 }] }],
  ram: { total_mb: 32768, samples: [{ t_ms: 0, used_mb: 9000 }, { t_ms: 1000, used_mb: 11000 }] },
  peaks: { vram: [{ gpu: 0, mb: 7400, pct: 60 }], ram: { mb: 11000, pct: 34 } },
});

export const monitoring = () => ({ tools: ['grafana', 'prometheus', 'loki', 'redis'].map((id) => ({ id, secret_set: false, source: 'default' })) });

export const database = () => {
  const v = { driver: 'sqlite', password_set: false };
  return { saved: v, active: v, restart_required: false, source: 'default', server_name: 'simulado', servers: ['simulado'] };
};

// ---------------------------------------------------------------- generation options
// What `GET /api/generation/options` answers: the eleven ways of making a video (some this simulated machine cannot run, with
// the reason) and the models a picture can be retouched with. The limits here are also the ones the mock refuses by.
export const ASPECT_RATIOS = ['16:9', '9:16', '1:1', '4:3', '3:4'];
export const QUALITIES = ['draft', 'normal', 'high'];

const DURATION = { min: 2, max: 30, default: 5 };
const video = (id, name, description, engine, over = {}) => ({
  id,
  name,
  description,
  engine,
  available: true,
  clip_seconds: 4,
  duration: DURATION,
  audio: engine === 'minimax-h3' || engine === 'ltx-2.3',
  default: false,
  ...over,
});
// What each option takes besides the prompt (`inputs`): limits measured by the server for a 12 GB card. The mock lets
// `h3-ref` and `h3-ref-draft` run so the References tab can be tried without the card the real H3 needs.
const FRAMES = { start_image: true, end_image: true };
const START = { start_image: true, end_image: false };
const SCENE = { start_image: false, end_image: false, scene: true };
const REFERENCES = { start_image: false, end_image: false, reference_images: { min: 1, max: 2 }, reference_videos: { max: 1, max_seconds: 2 }, reference_audios: { max: 1, max_seconds: 3 } };
const NO_H3 = 'MiniMax H3 does not fit this machine: it needs 14 GB of VRAM and 24 GB of RAM';
const NO_AD = 'the AnimateDiff motion module is not installed';

export const VIDEO_OPTIONS = [
  video('h3-full', 'MiniMax H3', 'The best quality: a picture or a prompt becomes a shot with its own sound. Slow.', 'minimax-h3', { inputs: FRAMES, available: false, reason: NO_H3, clip_seconds: 4.7 }),
  video('wan-high', 'Wan (high)', 'Wan 2.2 A14B: the best of the Wan family, much slower than the others.', 'wan', { inputs: START, estimate: 780, default: true }),
  video('ltx', 'LTX 2.3', 'A fast, good all-rounder that fits a 12 GB card; it can write the sound of the shot, speech included.', 'ltx-2.3', { inputs: FRAMES, estimate: 190, clip_seconds: 2 }),
  video('h3-draft', 'MiniMax H3 (draft)', 'MiniMax H3 with a turbo LoRA: much faster, a little less faithful. Good for trying a prompt.', 'minimax-h3', { inputs: FRAMES, available: false, reason: NO_H3, clip_seconds: 4.7 }),
  video('wan-medium', 'Wan (medium)', 'Wan 2.2 5B at 8-bit: a balance between quality and time.', 'wan', { inputs: START, estimate: 140 }),
  video('wan-low', 'Wan (low)', 'Wan 2.2 5B at 4-bit: the lightest Wan, for small cards.', 'wan', { inputs: START, estimate: 110 }),
  video('ad-high', 'AnimateDiff (high)', 'SD 1.5 with a motion module: the lightest way to move a picture, for very small cards; the result is rougher.', 'animatediff', { inputs: START, available: false, reason: NO_AD, clip_seconds: 6 }),
  video('ad-medium', 'AnimateDiff (medium)', 'SD 1.5 with a motion module: the lightest way to move a picture, for very small cards; the result is rougher.', 'animatediff', { inputs: START, available: false, reason: NO_AD, clip_seconds: 4 }),
  video('ad-low', 'AnimateDiff (low)', 'SD 1.5 with a motion module: the lightest way to move a picture, for very small cards; the result is rougher.', 'animatediff', { inputs: START, available: false, reason: NO_AD, clip_seconds: 2 }),
  video('h3-ref', 'MiniMax H3 (references)', 'MiniMax H3 guided by reference images, videos and audios instead of a start picture. Name the images <Picture 1>, <Picture 2>… in the prompt.', 'minimax-h3', { inputs: REFERENCES, clip_seconds: 4.7 }),
  video('h3-ref-draft', 'MiniMax H3 references (draft)', 'The references option with a turbo LoRA: much faster, a little less faithful.', 'minimax-h3', { inputs: REFERENCES, clip_seconds: 4.7 }),
  // Never the default; it takes the description of a 3D scene and nothing else, and has no estimate (it depends on the scene).
  video('blender', 'Blender (3D scene)', 'A 3D scene that Blender draws from a description: write it here, look at a frame and generate. No prompt, no pictures, no sound.', 'blender', { inputs: SCENE, clip_seconds: 5, duration: { min: 1, max: 30, default: 5 }, audio: false }),
];

const model = (id, name, description, kind, over = {}) => ({
  id,
  name,
  description,
  kind,
  available: true,
  text_to_image: true,
  strength: kind === 'img2img',
  negative_prompt: kind === 'img2img',
  max_variants: kind === 'img2img' ? 8 : 1,
  default: false,
  ...over,
});

export const IMAGE_MODELS = [
  model('image-edit-flux-kontext-q4', 'FLUX.1 Kontext', 'Changes the picture by its prompt, fast.', 'instruction', { default: true }),
  model('image-edit-qwen-image-edit-q4', 'Qwen-Image-Edit', 'Changes the picture by its prompt, precise and slower.', 'instruction', { available: false, reason: 'Qwen-Image-Edit is not installed' }),
  model('sdxl-juggernaut-xl-v9', 'Juggernaut XL v9', 'Starts from the picture with a strength: realistic photos.', 'img2img'),
  // the one that cannot start from a text alone (the server's models all can today): it lets the screens that list the models that draw show their filter
  model('sd-1-5', 'Stable Diffusion 1.5', 'Starts from the picture with a strength: light and general.', 'img2img', { text_to_image: false }),
];

// `MOCK_MODEL_MISSING=1`: what the server marks when a model of the catalog is not installed (not when the machine is too small): the
// AnimateDiff options and Qwen-Image-Edit say `model_missing` with the hint to add them, and `ltx`, listed as usable, is refused at
// creation with `reason: model_missing` (a model removed after the options were read). `h3-*` stays "does not fit this machine".
export const MODEL_MISSING = process.env.MOCK_MODEL_MISSING === '1';
export const MISSING_HINT = (name) => `Download ${name} in Models and try again.`;
if (MODEL_MISSING) {
  for (const o of VIDEO_OPTIONS.filter((v) => v.id.startsWith('ad-'))) Object.assign(o, { model_missing: true, hint: MISSING_HINT('the AnimateDiff motion module') });
  for (const m of IMAGE_MODELS.filter((x) => !x.available)) Object.assign(m, { model_missing: true, hint: MISSING_HINT(m.name) });
}

export const generationOptions = () => ({ video: VIDEO_OPTIONS, image_models: IMAGE_MODELS, aspect_ratios: ASPECT_RATIOS, qualities: QUALITIES });

// The vocabulary of `GET /api/assist/music-tags` (the song form's tag chips and combinations): without it the chips are empty and the form cannot
// be seen the way it looks against a real server.
/** The recognisers of `GET /api/music/recognizers`: the words always, the sound when its service runs, the style by MuQ-MuLan only with its weights. */
export const musicRecognizers = () => ({
  recognizers: [
    { id: 'whisper', available: true },
    { id: 'clap', available: false, reason: 'not_running', detail: 'LAION-CLAP is stopped (simulated)' },
    { id: 'muq', available: true },
  ],
});

const GENRES = ['indie pop', 'lo-fi', 'rock', 'electronic', 'jazz'];

/**
 * What `POST /api/assist` answers for `task: music` (the style and the lyrics of a song, only the style when it is instrumental, tags for the generators that read tags), for `task: tags`
 * and for `lyrics-from-transcript`: a fixed rule over the words of the text, not a language model. `422` for a text the "model" refuses (the word `refuse`), so the form's refusal is seen.
 */
export function musicAssist(body = {}) {
  const text = String(body.text ?? '').trim();
  if (/\brefuse\b/i.test(text)) return [422, { error: { code: 'assist_refused', message: 'the assistant declined to write this text (simulated)' } }];
  const words = text.split(/\s+/).filter(Boolean);
  const genre = GENRES[words.join('').length % GENRES.length];
  const subject = words.slice(0, 4).join(' ') || 'a song';
  const tagGenerator = body.generator === 'heartmula' || body.generator === 'diffrhythm2';
  const caption = `${genre} with warm, simple instruments about ${subject}`;
  const tags = [genre, 'warm', 'mid-tempo', 'melodic'].join(', ');
  const lyrics = body.instrumental === true ? '' : `[verse]\n${subject}, slowly\nlight on the water\n\n[chorus]\nsing it again\nsing it again\n`;
  if (body.task === 'tags') return [200, { tags }];
  if (body.task === 'lyrics-from-transcript') return [200, { caption, tags, lyrics: text ? `[verse]\n${text}` : '', unchanged_words: true }];
  return [200, { caption, lyrics, ...(tagGenerator ? { tags } : {}) }];
}

/** The answer of `POST /api/assist/listen`: how a piece of a song sounds, the same whatever the piece. */
export const musicListen = (method) => ({ seconds: 30, style: 'Warm lo-fi hip-hop with soft piano and a slow beat (simulated)', bpm: 84.2, keyscale: 'D minor', theme: method === 'whisper' ? 'a rainy evening' : '', sound: ['warm', 'soft', 'slow'], heard: ['lo-fi', 'chill', 'piano'], genre_unknown: false, no_words: method !== 'whisper' });

export const musicTags = () => ({
  categories: [
    { id: 'genre', tags: ['pop', 'rock', 'jazz', 'electronic', 'classical', 'hip-hop', 'r&b', 'country', 'reggae', 'blues', 'folk', 'metal', 'punk', 'disco', 'funk', 'soul', 'indie', 'edm', 'house', 'techno', 'ambient', 'lo-fi', 'k-pop', 'j-pop', 'c-pop', 'latin', 'reggaeton', 'bossa nova'] },
    { id: 'mood', tags: ['happy', 'sad', 'energetic', 'calm', 'romantic', 'melancholic', 'uplifting', 'dark', 'dreamy', 'aggressive', 'peaceful', 'nostalgic', 'hopeful', 'mysterious', 'playful', 'epic', 'chill', 'intense'] },
    { id: 'instrument', tags: ['piano', 'guitar', 'acoustic guitar', 'electric guitar', 'bass', 'drums', 'violin', 'cello', 'saxophone', 'trumpet', 'flute', 'synth', 'strings', 'orchestra', 'choir', '808', 'harp', 'organ', 'ukulele', 'harmonica'] },
    { id: 'tempo', tags: ['slow', 'moderate', 'fast', 'very fast', 'ballad', 'uptempo', 'mid-tempo', 'groovy'] },
    { id: 'vocal', tags: ['male vocal', 'female vocal', 'duet', 'rap', 'whisper', 'powerful vocals', 'falsetto', 'soprano', 'baritone', 'tenor', 'alto', 'harmonies', 'a cappella'] },
    { id: 'era', tags: ['80s', '90s', '2000s', 'modern', 'retro', 'vintage', '70s', '60s', 'futuristic'] },
    { id: 'production', tags: ['cinematic', 'hi-fi', 'acoustic', 'live', 'studio', 'raw', 'polished', 'minimalist', 'layered', 'atmospheric'] },
  ],
  combos: [
    { id: 'chill-lofi', name: 'Chill Lo-fi', tags: ['lo-fi', 'chill', 'piano', 'slow'] },
    { id: 'epic-cinematic', name: 'Epic Cinematic', tags: ['cinematic', 'epic', 'orchestra', 'strings'] },
    { id: 'upbeat-pop', name: 'Upbeat Pop', tags: ['pop', 'happy', 'energetic', 'female vocal'] },
    { id: 'dark-electronic', name: 'Dark Electronic', tags: ['electronic', 'dark', 'synth', 'modern'] },
    { id: 'acoustic-ballad', name: 'Acoustic Ballad', tags: ['acoustic', 'ballad', 'guitar', 'romantic'] },
    { id: 'retro-synthwave', name: 'Retro Synthwave', tags: ['80s', 'synth', 'electronic', 'retro'] },
    { id: 'jazz-cafe', name: 'Jazz Cafe', tags: ['jazz', 'piano', 'saxophone', 'calm'] },
    { id: 'hiphop-beat', name: 'Hip-Hop Beat', tags: ['hip-hop', '808', 'bass', 'rap'] },
    { id: 'rock-anthem', name: 'Rock Anthem', tags: ['rock', 'electric guitar', 'drums', 'powerful vocals'] },
    { id: 'ambient-meditation', name: 'Ambient Meditation', tags: ['ambient', 'peaceful', 'atmospheric', 'slow'] },
  ],
});

/** The fields of `defaults.animate` the server writes for the installed animation engine, with the path it took each from. */
/** The editing model the server writes into `defaults.retouch` of an import that redraws a picture. */
const EDITING_MODEL = 'models/flux1-kontext-dev-Q4_K_M.gguf';
const ANIMATE_DEFAULTS = { model: '/mock/models/video/ltx-2.3-22b-distilled-Q4_K_M.gguf', text_encoder: '/mock/models/text_encoders/gemma-3-12b-it-Q4_K_M.gguf' };

/**
 * What the server's dataset import makes of a file, in the two modes it is asked for. The format is the server's: a JSON list of `[id, title, lora_info,
 * full_prompt]` tuples of strings, where `full_prompt` is the description followed by marker lines (`Lyrics:`, `Language:`, `BPM:`, `Duration:` and
 * `Key:` for music; `Dialogue:`, `Motion:`, `Seed:` for video). Answers null for what is not that (the server answers 422).
 */
export const readDataset = (content, mode, descriptions = {}, pictures = {}) => {
  let rows;
  try {
    rows = JSON.parse(content);
  } catch {
    return null;
  }
  if (!Array.isArray(rows) || !rows.length || !rows.every((r) => Array.isArray(r) && r.length >= 4 && r.every((c) => typeof c === 'string'))) return null;
  const MARK = /^(Lyrics|Tags|Language|BPM|Duration|Key|Dialogue|Motion|Seed|Negative|Speed|Silence|Variants|Blender|Image|Edit from|Ends on|After|Refresh|Speech):(.*)$/;
  // the lines of a take at a time of the clip: `Action at 1.5:`, `Dialogue (Marta) at 2:`, `Offscreen at 3 (radio, female):`
  const TIMED = /^(Action|Dialogue \([^)]*\)|Offscreen) at (\d+(?:\.\d+)?)\s*(?:\([^)]*\))?:\s*(.*)$/;
  const TAKE = ['image', 'edit from', 'ends on', 'after', 'refresh', 'speech'];
  const read = rows.map(([id, , , full]) => {
    const lines = full.split('\n');
    const marks = {};
    const text = [];
    const timed = [];
    let blenderLines = 0;
    for (const l of lines) {
      const at = mode === 'video' ? TIMED.exec(l.trim()) : null;
      if (at) {
        timed.push({ at: Number(at[2]), kind: at[1].split(' ')[0].toLowerCase(), line: at[3].trim() });
        continue;
      }
      const m = MARK.exec(l.trim());
      // the lines of a take are markers of a video dataset only (in the other modes they stay as text)
      if (m && TAKE.includes(m[1].toLowerCase()) && mode !== 'video') {
        if (l.trim()) text.push(l.trim());
        continue;
      }
      // a `Blender:` line is a marker of a storyboard and of graphics (in a songs dataset it stays as text)
      if (m && (m[1] !== 'Blender' || mode === 'video' || mode === 'motion')) {
        if (m[1] === 'Blender') blenderLines += 1;
        marks[m[1].toLowerCase()] = m[2].trim();
      } else if (l.trim()) text.push(l.trim());
    }
    const description = text.join(' ');
    const blender = marks.blender;
    const discarded = blender !== undefined && marks.motion !== undefined ? ['Motion: a 3D scene has no motion prompt'] : [];
    if (blender !== undefined) delete marks.motion;
    // what the real server refuses: an entry with no text, a Dialogue line whose text is not between quotes, and a bad Blender line
    const reject =
      blender !== undefined && (blenderLines > 1 || !isSceneName(blender))
        ? 'Blender line must be one plain <name>.scene.json'
        : !description && blender === undefined
          ? 'entry yields an empty prompt'
          : mode === 'video' && marks.dialogue !== undefined && !/"[^"]+"/.test(marks.dialogue)
            ? 'Dialogue line without quoted text'
            : null;
    return { id, description, marks, reject, discarded, timed, take: mode === 'video' && (timed.length > 0 || TAKE.some((k) => marks[k] !== undefined)) };
  });
  const usable = read.filter((r) => !r.reject);
  const quiet = usable.filter((r) => !(mode === 'music' ? r.marks.lyrics : r.marks.dialogue)).length;
  const mapped = (r) => [`prompt ← ${r.description.length} chars`, ...Object.entries(r.marks).map(([k, v]) => `${k} ← ${v.slice(0, 40)}`), ...r.discarded.map((d) => `discarded: ${d}`)];
  // what the server says about the 3D scenes: a line with no file, a file no line names and a description that does not pass
  const named = usable.filter((r) => r.marks.blender !== undefined).map((r) => r.marks.blender);
  const warnings =
    mode === 'music'
      ? []
      : [
          ...usable.filter((r) => r.marks.blender !== undefined && !descriptions[r.marks.blender]).map((r) => `scene "${r.id}": its Blender line names ${r.marks.blender}, which is not in descriptions`),
          ...Object.keys(descriptions).filter((name) => !named.includes(name)).map((name) => `description ${name} is not named by any scene`),
          ...Object.entries(descriptions).filter(([name]) => named.includes(name)).flatMap(([name, d]) => descriptionProblems(d, SCENE_SECONDS).map((p) => `description ${name} does not pass: ${p}`)),
        ];
  // the pictures a take starts from: the ones the entries name against the ones given (video only)
  if (mode === 'video') warnings.push(...pictureWarnings(usable.map((r) => ({ id: r.id, image: r.marks.image, retouch: r.marks['edit from'], refresh: r.marks.refresh })), pictures));
  const key = mode === 'music' ? 'tracks' : mode === 'motion' ? 'graphics' : 'scenes';
  // a scene that asks to animate (`Motion:`) needs `defaults.animate`: the server writes it with the animation engine installed on this machine and says which fields it wrote
  // (`MOCK_ANIMATION_ENGINE=none`: no engine, the draft stays for the person to fill in)
  const animates = mode === 'video' && usable.some((r) => r.marks.motion || r.take);
  const engine = animates && process.env.MOCK_ANIMATION_ENGINE !== 'none' ? ANIMATE_DEFAULTS : null;
  if (engine) warnings.push(...Object.entries(engine).map(([field, path]) => `defaults.animate.${field} was not set: ${path}`));
  // a scene that redraws a picture (`Edit from:`) needs the editing model of the machine, which the draft of an import gets from the server too
  const edits = mode === 'video' && usable.some((r) => r.marks['edit from']);
  if (edits) warnings.push(`defaults.retouch was not set: the editing model of this machine (${EDITING_MODEL})`);
  const defaults = engine || edits ? `defaults:\n${engine ? `  animate:\n${Object.entries(engine).map(([field, path]) => `    ${field}: ${path}`).join('\n')}\n` : ''}${edits ? `  retouch:\n    model_set:\n      diffusion_model: ${EDITING_MODEL}\n      edit: true\n` : ''}\n` : '';
  // the movement prompt of a clip: its `Motion:` and then what happens at each time, in order
  const motionOf = (r) => [r.marks.motion, ...r.timed.slice().sort((a, b) => a.at - b.at).map((t) => t.line)].filter(Boolean).join('. Then ');
  const yamlOf = (r) => `  - id: ${JSON.stringify(r.id)}\n    prompt: ${r.description}${mode === 'music' && r.marks.lyrics ? `\n    lyrics: ${r.marks.lyrics}` : ''}${mode === 'music' && r.marks.tags ? `\n    tags: ${r.marks.tags.split(',').map((t) => t.trim()).join(',')}` : ''}${mode === 'video' && (r.marks.motion || r.take) ? `\n    animate: true${motionOf(r) ? `\n    motion_prompt: ${motionOf(r)}` : ''}` : ''}${mode === 'video' && r.take && r.marks.duration ? `\n    animation:\n      frames: ${Math.max(9, Math.round((Number(r.marks.duration) * 24 - 1) / 8) * 8 + 1)}` : ''}${mode === 'video' && r.marks.image ? `\n    image: ${r.marks.image}` : ''}${mode === 'video' && r.marks['edit from'] ? `\n    retouch: ${r.marks['edit from']}` : ''}${mode === 'video' && r.marks.refresh ? `\n    refresh: ${r.marks.refresh}` : ''}${mode === 'video' && r.marks.after ? `\n    depends_on: ${r.marks.after}` : ''}${mode === 'video' && r.marks['ends on'] ? `\n    end_from: ${r.marks['ends on']}` : ''}${mode === 'video' && r.marks.dialogue ? `\n    tts_text: ${/"([^"]+)"/.exec(r.marks.dialogue)[1]}` : ''}${mode === 'motion' && r.marks.duration ? `\n    duration: ${r.marks.duration}` : ''}${(mode === 'video' || mode === 'motion') && r.marks.blender ? `\n    blender:\n      build: ${r.marks.blender}` : ''}`;
  return {
    yaml: `# Generated by \`veritmo import --mode ${mode}\`.\n\nproject: imported\n\noutput:\n  mode: ${mode}\n\n${defaults}${key}:\n${usable.map(yamlOf).join('\n')}\n`,
    report: `${read.map((r) => (r.reject ? `[${r.id}]\n  rejected: ${r.reject}` : `[${r.id}]\n${mapped(r).map((m) => `  mapped: ${m}`).join('\n')}`)).join('\n')}\nimported ${usable.length}, ${mode === 'music' ? 'instrumental' : 'silent'} ${quiet}, rejected ${read.length - usable.length}\n`,
    entries: read.map((r) => ({ id: r.id, mapped: r.reject ? [] : mapped(r), discarded: r.reject ? [r.reject] : null })),
    imported: usable.length,
    silent: mode === 'video' ? quiet : 0,
    instrumental: mode === 'music' ? quiet : 0,
    rejected: read.length - usable.length,
    warnings,
  };
};
