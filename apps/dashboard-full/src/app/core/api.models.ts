// Typed mirror of the management API (docs/http-api.md). Pipeline event
// fields follow docs/events.md: absent means absent — check presence,
// never falsiness.

export interface ProjectSummary {
  id: string;
  name: string;
  mode: 'video' | 'images' | 'music' | 'models3d' | '';
  scene_count: number;
  /** Songs of a music project. */
  track_count?: number;
  /** The project's label: true (for adults), false (reviewed, fine for everyone), absent (not reviewed). */
  adult?: boolean;
  invalid?: boolean;
  error?: string;
  /** Who made the project: a client name, `embedded` (a normal project) or `unknown`. */
  client?: string;
  /** Only on a generation API project (listed with `managed=include`), an animation of the music mode (`managed=all`), a project with a story (`story`) or a project made from a song (`videoclip`). */
  kind?: ProjectKind;
  /** The song the project was made from (the server writes it with the project of a videoclip; absent for any other, and for a videoclip made before the server kept it). */
  song?: { project: string; track: string; variant: number };
}

/**
 * What a project row is when it is not an ordinary one: an item of the generation API, an animation of the music mode (`music_motion`, only with `managed=all`), or an
 * ordinary project that has the story of a film (`story`) or was made from a song (`videoclip`), both derived by the server: the dashboard only reads them.
 */
export type ProjectKind = 'generation' | 'image_edit' | 'video_edit' | 'model_generation' | 'music_motion' | 'story' | 'videoclip';

/** One client label in use (`GET /api/clients`): its colour (`#rrggbb`, the chosen one or the default one worked out from the name) and how many items of each kind carry it. */
export interface ClientLabel {
  name: string;
  color: string;
  counts: { projects: number; animations: number; generations: number; image_edits: number; video_edits: number; model_generations: number };
  total: number;
  /** RFC 3339: the latest creation or update among the items with this label. */
  last_used: string;
}

/** What `PATCH /api/projects/{id}` changes: only the fields sent. `null` removes the client or the label. */
export interface ProjectPatch {
  name?: string;
  client?: string | null;
  adult?: boolean | null;
}

/** One kept version of a project's definition (the text a save replaced). */
export interface ProjectVersion {
  version: number;
  created_at: string;
  reason: 'save' | 'patch' | 'fix' | 'run' | 'extend' | 'restore' | 'import';
  bytes: number;
}

export interface ProjectVersionText extends ProjectVersion {
  yaml: string;
}

/** The answer of a restore: the version that was restored and the project as it is now. */
export interface ProjectRestored {
  restored: number;
  project: ProjectSummary;
}

export interface Motion {
  type: string;
  intensity?: number;
}

export interface Look {
  grain: number;
  white_balance: string;
}

/** Diffusion model + text encoder + VAE, used instead of `defaults.model` (Krea 2). */
export interface ModelSet {
  diffusion_model: string;
  /** The text encoder of an ordinary set; an editing set has none (it has `clip_l` and `t5xxl`). */
  llm?: string;
  vae: string;
  cfg_scale?: number;
  /** An editing model (FLUX.1 Kontext): a scene's `init_image` is the picture to edit and the prompt the instruction. */
  edit?: boolean;
  clip_l?: string;
  t5xxl?: string;
  /** The other family of editing models (Qwen-Image-Edit): `llm` with its vision projector instead of `clip_l` and `t5xxl`. */
  llm_vision?: string;
  /** The third family (Ideogram 4.6): only `diffusion_model`, `llm` and `vae`; with `edit` it edits pictures, and its licence does not allow commercial use. */
  ideogram?: boolean;
}

export type AnimateEngine = 'wan' | 'animatediff' | 'minimax-h3' | 'ltx-2.3';

/** Image-to-video models and optional settings (`defaults.animate`): Wan, or AnimateDiff when `engine` says so. */
export interface AnimateSettings {
  /** Absent means Wan. `minimax-h3` (video + audio) is chosen in the engine selector or in the YAML; the quality levels leave its files and settings alone. */
  engine?: AnimateEngine;
  /** MiniMax-H3: the Qwen3-VL text encoder and the audio VAE (`diffusion_model` and `vae` are its DiT and video VAE). */
  llm?: string;
  audio_vae?: string;
  /** LTX-2.3: the embeddings-connectors file (its other files are `diffusion_model`, `vae`, `audio_vae` and `llm`, the Gemma encoder). */
  connectors?: string;
  lora?: string;
  /** MiniMax-H3: the scene's picture is the clip's first frame (the FL2VA model) instead of a reference image. */
  first_frame?: boolean;
  /** MiniMax-H3 and LTX-2.3: the audio the model writes is mixed in as ambience under the narration (off when absent). */
  model_audio?: boolean;
  /** LTX-2.3: that audio carries a voice (a line asked of the model), so it is mixed at full level instead of as ambience. */
  model_audio_speech?: boolean;
  /** Wan files; neither required nor used with AnimateDiff. */
  diffusion_model?: string;
  t5xxl?: string;
  vae?: string;
  /** AnimateDiff: an SD 1.5 checkpoint, the motion module and how far frames may move from the still (0 < strength <= 1). */
  checkpoint?: string;
  motion_module?: string;
  strength?: number;
  resolution?: string;
  frames?: number;
  fps?: number;
  steps?: number;
  cfg_scale?: number;
  /** Turns on the two-expert mode (Wan A14B): `diffusion_model` is then the low-noise expert. */
  high_noise_diffusion_model?: string;
  high_noise_steps?: number;
  high_noise_cfg_scale?: number;
  /** What a clip does when the scene lasts longer: `forward` plays it once and holds its last frame; absent or `loop` goes forward and back. */
  playback?: 'loop' | 'forward';
}

export interface Scene {
  id: string;
  prompt: string;
  negative_prompt: string;
  seed?: number;
  tts_text: string;
  speed: number;
  /** The Piper voice that narrates this scene (`voices/<name>.onnx`); absent = the project's voice. */
  voice?: string;
  /** The speaker of a multi-speaker voice; absent = the project's speaker for the project's voice, else the first. */
  speaker?: number;
  variants?: number;
  lora: string;
  silence_seconds?: number;
  /** A 3D scene built in Blender from a description in `sources/` (`build` is that file's plain name). */
  blender?: { build: string; samples?: number };
  motion?: Motion;
  look?: Look;
  /** Opt in to the animate phase (Wan); needs defaults.animate. */
  animate?: boolean;
  /** Video prompt; falls back to the scene prompt when empty. */
  motion_prompt?: string;
  /** This scene's own `defaults.animate.playback`. */
  playback?: 'loop' | 'forward';
  /** The animation ends on a picture (of the sources, or of a later scene): it then plays forward only. */
  end_image?: string;
  end_from?: string;
  /** The scene's own picture: a file in the project's sources folder, instead of generating one. '' = chosen but not picked yet. */
  image?: string;
  /** The scene's own video: a file in the sources folder, instead of generating and animating a picture. '' = chosen but not picked yet. */
  clip?: string;
  /** The part of the clip the scene uses, in seconds from the start of the file; absent = the whole clip. */
  clip_start?: number;
  clip_end?: number;
  /** How fast the scene's video plays (1 = its own speed, 0.5 half, 2 double); absent = automatic. */
  clip_speed?: number;
  /** The crossfade into this scene from the previous one; absent = the project's, 0 = a hard cut. */
  transition_seconds?: number;
  /** The kind of that transition (ffmpeg xfade name); absent = the project's. */
  transition?: string;
  /** A picture the generation starts from (img2img): a file in the sources folder. '' = enabled but not picked yet. */
  init_image?: string;
  /** How far the result may depart from init_image, 0 to 1 (default 0.6). */
  strength?: number;
  /** More pictures Ideogram 4.6 looks at together with `init_image` (up to 3, files of the sources folder); only with an Ideogram project. */
  retouch_refs?: string[];
  /** This scene's own render settings; absent = the project's. */
  render?: SceneRender;
  /** This scene's own Wan settings (only used when it animates); absent = the project's. */
  animation?: SceneAnimation;
  /** The vision model that wrote the prompt from a reference picture or clip; only a record. */
  described_by?: string;
  /** The scene is an animated HTML page (written by the model, drawn with Chrome) described by this text. '' = chosen but not written yet. */
  motion_graphic?: string;
  /**
   * The scene is drawn by a part of the music-motion catalog: its name, or `auto` so the model chooses one from `motion_graphic`.
   * '' = chosen but not picked yet. It excludes the scene's own picture, clip, starting picture and animation.
   */
  motion_part?: string;
  /** The parameters of that part, typed as the catalog says. */
  motion_params?: Record<string, unknown>;
  /** One line shown under the scene (up to 120 characters). */
  motion_text?: string;
  /** The tempo the part follows, 40 to 240. */
  motion_bpm?: number;
  /** An animated title or lower third drawn over the scene's video. */
  overlay?: SceneOverlay;
}

/** Where in the frame an overlay goes. */
export type OverlayPosition = 'top' | 'center' | 'bottom';

/** A transparent animated page drawn over a scene. */
export interface SceneOverlay {
  /** The text to show, or a description of what to show. */
  text: string;
  /** Seconds within the scene; absent = from the start / to the end of the scene. */
  start?: number;
  end?: number;
  /** Absent = bottom. */
  position?: OverlayPosition;
}

/** The stored page of a motion-graphic scene or overlay (`GET /api/projects/{id}/scenes/{scene}/motion`). */
export interface MotionPage {
  scene: string;
  overlay: boolean;
  exists: boolean;
  html: string;
  /** The page ready for a sandboxed frame; moved with postMessage({type: 'seek', t}). */
  preview?: string;
  duration: number;
  /** generated: as the model wrote it; edited: changed since; supplied: written by hand. */
  origin?: 'generated' | 'edited' | 'supplied';
  summary?: string;
  model?: string;
  browser?: string;
}

/** A 3D scene description as the server stores it: `description` as written, `resolved` with every key in seconds and every colour `#rrggbb`. */
export interface BlenderDescription {
  name: string;
  description: Record<string, unknown>;
  resolved?: Record<string, unknown>;
}

/** The answer of writing or changing a description: who wrote it and in how many attempts. */
export interface BlenderWritten extends BlenderDescription {
  provider: string;
  model: string;
  attempts: number;
}

/** The answer of `POST .../motion/revise`: the revised page and who retimed it. */
export interface MotionRevision extends MotionPage {
  revised: { provider: string; model: string };
}

/** Each field is optional: absent means the project's value. */
/** Generation settings found in an imported picture or clip; every field is optional. */
export interface GenerationMetadata {
  prompt?: string;
  negative_prompt?: string;
  seed?: number;
  steps?: number;
  cfg_scale?: number;
  sampler?: string;
  model?: string;
  width?: number;
  height?: number;
  strength?: number;
}

/** What uploading a starting picture answers: its name and the settings it carried, if any. */
export interface PictureUploadResult {
  name: string;
  metadata?: GenerationMetadata;
}

export interface SceneRender {
  resolution?: string;
  steps?: number;
  cfg_scale?: number;
}

export interface SceneAnimation {
  resolution?: string;
  frames?: number;
  steps?: number;
}

/** One song request of a music project (`tracks:` in scenes.yaml). Absent optionals are not sent to the engine. */
export interface Track {
  id: string;
  /** The style description (caption); required. */
  prompt: string;
  lyrics?: string;
  instrumental?: boolean;
  duration_seconds?: number;
  bpm?: number;
  keyscale?: string;
  timesignature?: string;
  vocal_language?: string;
  /** Voice asked for in the caption (female, male, duet, child, choir, deep); absent: the model chooses. */
  vocals?: string;
  /** HeartMuLa generator only: the style as comma-separated tags (piano,happy,wedding). */
  tags?: string;
  seed?: number;
  variants?: number;
  /** Absent: the language model runs only when the track has no lyrics of its own. */
  use_lm?: boolean;
  /** The title written in the tags of the mp3 (the id, spaced, when absent). */
  title?: string;
  /** `off` for no cover, or a picture of the project's sources to use as it is; absent: as the project. */
  cover?: string;
  /** An installed adapter (LoRA) and its strength; unset inherits the project's. */
  adapter?: string;
  adapter_scale?: number;
  /** Transforms an existing song (`source`) instead of creating a new one. */
  task?: MusicTask;
  /** A file in the project's sources folder (not a path). */
  source?: string;
  /** A song the person brought (an MP3 or WAV of `sources/`): the track copies it as it is, with no `prompt` and none of the generation fields. */
  own_song?: string;
  /** The person's word that the song and its lyrics are theirs, written by the server with the date and the client when the song was added. */
  rights_confirmed?: boolean;
  /** A new song's timbre reference: a file in the sources folder. */
  reference?: string;
  cover_strength?: number;
  repaint_start?: number;
  repaint_end?: number;
  /** extract: the instrument or voice to isolate. */
  stem?: string;
}

/** The soundtrack of a video project: generated from `prompt`, or the source file `file`. */
export interface BackgroundMusic {
  prompt?: string;
  file?: string;
  volume?: number;
  fade_seconds?: number;
  ducking?: boolean;
  seed?: number;
}

/** What a track does with its source song; absent means a new song. */
export type MusicTask = 'cover' | 'cover-nofsq' | 'repaint' | 'extract';

/** An audio file in a project's sources folder (GET /api/projects/{id}/sources). */
export interface SourceInfo {
  name: string;
  /** audio (mp3, wav), image, video (a clip a scene can use), blend (a Blender scene), scene (a 3D description), font or model (a `.glb`); older servers do not say. */
  kind?: 'audio' | 'image' | 'video' | 'blend' | 'scene' | 'font' | 'model';
  /** Only for videos: the scenes that use it as their clip (empty: nobody, so it can be deleted). */
  used_by?: string[];
  /** Only for models: the animations the file has (possibly none), its triangles and the pictures of the sources it names. */
  clips?: string[];
  triangles?: number;
  needs?: string[];
  size: number;
  modified: string;
}

/** The clip a project kept for one of its scenes (GET /api/clips). */
export interface KeptClip {
  project: string;
  scene: string;
  /** clip: the finished clip of the scene; animation: its complete animation (forward and back, or forward only: the list does not say). Older servers do not say. */
  kind?: 'clip' | 'animation';
  size: number;
  modified: string;
  /** Who made the clip's project (a client name, `embedded` or `unknown`). */
  client?: string;
  /** Only when the project is a managed one: an animation of the music mode is `music_motion` (asked with `managed=all`). */
  project_kind?: ProjectKind;
  /** How a motion-graphic scene's page was made (the model that wrote it, the browser); absent for any other scene. */
  motion?: string;
}

/** Engine models and generation parameters shared by every track (`defaults.music`). */
export interface MusicSettings {
  models_dir?: string;
  lm_model?: string;
  synth_model?: string;
  output_format?: 'mp3' | 'wav';
  /** How the engine runs: a program per phase (default) or one ace-server for the run. */
  engine?: 'cli' | 'server';
  /** Which model makes the songs: ace-step (default) or heartmula (optional, runs in a container or on another machine). */
  generator?: 'ace-step' | 'heartmula' | 'diffrhythm2';
  /** With the server: keep the models in GPU memory between jobs (default true). */
  keep_loaded?: boolean;
  mp3_bitrate?: number;
  lm_temperature?: number;
  lm_cfg_scale?: number;
  lm_top_p?: number;
  lm_top_k?: number;
  lm_negative_prompt?: string;
  inference_steps?: number;
  guidance_scale?: number;
  shift?: number;
  solver?: string;
  vocal_language?: string;
  /** Default voice of the tracks that set none. */
  vocals?: string;
  /** Text put in front of every track's prompt to form its caption. */
  style_prefix?: string;
  /** Adapter (LoRA) and strength every track uses unless it sets its own. */
  adapter?: string;
  adapter_scale?: number;
  /** Written in the tags of every mp3 (the project's name when absent). */
  artist?: string;
  /** `auto`: a cover per song made with the project's image model; absent or `off`: none. */
  cover?: 'auto' | 'off';
  /** Evens every exported song to this integrated loudness (LUFS); absent leaves each song as made. */
  loudness_lufs?: number;
}

/** The design of the motion scenes of a project (the server's `MusicDesign`); each field is optional here. */
export interface MotionDesign {
  dark?: string;
  light?: string;
  accent?: string;
  display?: string;
  body?: string;
  default_mode?: 'dark' | 'light';
  modes?: Record<string, 'dark' | 'light'>;
  concept?: string;
  verse_style?: string;
  hit_style?: string;
}

/** What the motion scenes of a project share (`defaults.motion`). */
export interface MotionDefaults {
  /** The tempo when a scene names none (120 if absent). */
  bpm?: number;
  design?: MotionDesign;
  /** An audio file of the project's sources: the scenes follow its beats and it is their soundtrack. */
  song?: string;
}

/** An entry of `models:` of a project of the mode `models3d`: the text or the picture of one object and how its model is made. */
export interface ModelEntry {
  id: string;
  /** The text of one object alone, up to 1000 characters; not with `image`. */
  prompt?: string;
  /** A picture of `sources/` the model is made from; not with `prompt`. */
  image?: string;
  engine?: string;
  detail?: string;
  /** One to four models with different seeds (one for an entry with its own picture). */
  variants?: number;
  seed?: number;
  adult?: boolean;
}

export interface ProjectConfig {
  project: string;
  /** true: for adults (18+); false: reviewed and fine for everyone; absent: not reviewed. */
  adult?: boolean;
  output_file?: string;
  output: { mode: string; file: string; contact_sheet: boolean };
  defaults: {
    model: string;
    voice: string;
    /** The speaker of `voice` when that model holds several (0, the first, if absent). */
    voice_speaker?: number;
    resolution: string;
    sampler: string;
    steps: number;
    fps: number;
    subject_prompt: string;
    negative_prompt: string;
    lora_model_dir: string;
    model_set?: ModelSet;
    animate?: AnimateSettings;
    music?: MusicSettings;
    /** Crossfade between scenes in seconds (0 or absent = hard cuts); a scene's own value overrides it. */
    transition_seconds?: number;
    /** Kind of transition between scenes (absent = "fade", the crossfade); a scene's own overrides it. */
    transition?: string;
    /** The tempo, design and song of the scenes drawn by a part of the catalog. */
    motion?: MotionDefaults;
    /** Only in the mode `models3d`: the engine and the detail of the entries that say none. */
    models3d?: { engine?: string; detail?: string };
  };
  /** Only in the mode `models3d`: the objects to make, one model (or several variants) each. */
  models?: ModelEntry[];
  scenes: Scene[];
  /** Background music of a video project. */
  bgm?: BackgroundMusic;
  /** Music projects only (`output.mode: music`); scenes are then empty. */
  tracks?: Track[];
  /** Timelines of clips rendered into one song each (music projects). */
  mixes?: Mix[];
  /** Songs marked as keepers (music projects): the track and the seed it was made with. */
  favorites?: Favorite[];
}

/** A song marked as a keeper; the seed identifies it across changes in how many variants a track makes. */
export interface Favorite {
  track: string;
  seed: number;
}

export interface ConfigResponse {
  yaml: string;
  parsed?: ProjectConfig;
  valid: boolean;
  warnings?: string[];
  error?: string;
}

export type CachePhaseState = 'hit' | 'run' | 'always' | 'n/a';

export interface CacheReport {
  mode: string;
  cold: boolean;
  scenes: { scene_id: string; phases: Record<string, CachePhaseState> }[];
}

export type RunState =
  | 'queued'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'cancelled'
  | 'interrupted';

/** The states a run can be deleted in. */
export const FINISHED_RUN_STATES: readonly RunState[] = ['succeeded', 'failed', 'cancelled', 'interrupted'];

/** Either `ids` or a filter, never both (the server refuses the mix). */
export interface RunsDeleteRequest {
  ids?: string[];
  project?: string;
  states?: RunState[];
  /** RFC 3339; compared with the run's creation time. */
  before?: string;
  /** Also remove the output folder (out/<name>) of each deleted run. */
  delete_files?: boolean;
}

export interface RunsDeleteResult {
  deleted: number;
  /** Output folders removed when `delete_files` was requested. */
  files_removed?: number;
  /** Runs that were queued or running and so were not deleted. */
  skipped_active: string[];
}

export interface Run {
  id: string;
  project: string;
  state: RunState;
  /** The server that made the run, when several share the history. */
  server?: string;
  gpu: string;
  keep_tmp: boolean;
  force: boolean;
  only?: string;
  vram_warn_mb: number;
  mode?: string;
  created_at: string;
  started_at?: string;
  finished_at?: string;
  artifact?: string;
  error?: string;
  error_code?: string;
  error_values?: Record<string, unknown>;
  /** False when the run's project or files are gone: nothing to link (the run stays in the history and the statistics). */
  result_available?: boolean;
  /** The memory mode the run used: `low` when part of the models stayed in RAM because the card was short. Absent from an older server. */
  memory?: 'normal' | 'low';
}

export interface RunRequest {
  gpu?: string;
  keep_tmp?: boolean;
  force?: boolean;
  only?: string;
  vram_warn_mb?: number;
  mode?: string;
}

export interface LaunchResponse {
  run: Run;
  queue_position: number;
  /** Warnings that do not stop the run (little free disk space). */
  warnings?: string[];
}

/** One verbatim pipeline event (docs/events.md). */
export interface PipelineEvent {
  timestamp: string;
  type:
    | 'pipeline_start'
    | 'phase_start'
    | 'phase_end'
    | 'skipped'
    | 'warn'
    | 'error'
    | 'pipeline_end';
  scene_id?: string;
  phase?: string;
  duration_ms?: number;
  artifact?: string;
  message?: string;
  /** The reason of an `error` as a code with its figures, when it is one of the known ones. */
  code?: string;
  values?: Record<string, unknown>;
}

/** Server-originated `run-state` SSE notification. */
export interface RunStatePayload {
  id: string;
  state: RunState;
  queue_position?: number;
  artifact?: string;
  error?: string;
}

export interface ImportEntryReport {
  id: string;
  mapped: string[];
  discarded: string[];
  rejected?: string;
}

export interface ImportPreview {
  yaml: string;
  report: string;
  entries: ImportEntryReport[];
  imported: number;
  silent: number;
  /** Instrumental tracks of a music import. */
  instrumental?: number;
  rejected: number;
  /** What the server set for the person (the fields of `defaults.animate` it wrote for a `Motion:` dataset) or warns about; shown as it wrote it. */
  warnings?: string[];
}

/** What an import produces: scenes for a video project, tracks for a music one. */
export type ImportMode = 'video' | 'motion' | 'music' | 'models3d';

export interface ImportResult {
  id: string;
  mode: ImportMode;
}

export interface BinaryStatus {
  name: string;
  required: boolean;
  present: boolean;
  path?: string;
  version?: string;
  fix?: string;
  /** Where it renders when it has several (Blender: the Cycles devices); not shown yet. */
  devices?: string[];
  /**
   * How the installation page brings this program: the features that install it (with the titles the page shows) or `base`
   * (it comes with every install). Absent when the page does not install it on that system (`fix` is then what to do) and in
   * every program of a report from an older server.
   */
  setup?: {
    features?: { id: string; title: { es: string; en: string } }[];
    base?: boolean;
    /** `release`: the manifest the page installs from, so it is what the install will do; `program`: only the one the program was built with, an earlier release may differ. */
    manifest?: 'release' | 'program';
  };
  /** The program is on the disk (`path`) and does not start: that is not «missing», and installing it again does not fix it (`setup` is then absent). `present` is false while it is broken. */
  broken?: boolean;
  /** With `broken`: what the system said, in one line (the one that tells the cause). */
  problem?: string;
  /** With `broken`: the shared libraries of the system it cannot find (`libSM.so.6`). */
  libs?: string[];
  /** With `broken`: the packages of Debian or Ubuntu that bring those libraries (`libsm6`); a library with no known package has none here. */
  packages?: string[];
  /** With `broken`: what to type to install `packages`, on a system whose package manager is known (`sudo apt install libsm6`). */
  install_command?: string;
}

export interface AssetEntry {
  name: string;
  size: number;
  /** The speakers of a Piper voice that holds several (absent for the usual single one). */
  speakers?: VoiceSpeaker[];
}

export interface VoiceSpeaker {
  id: number;
  name: string;
}

export interface GpuStatus {
  index: number;
  name: string;
  free_vram_mb: number;
  /** The card's memory, whatever the desktop holds right now. */
  total_vram_mb?: number;
  /** How many times slower than the reference machine (an RTX 5060 Ti) the card has been in the renders and animations of its runs; absent until there are enough. */
  speed_factor?: number;
  speed_samples?: number;
  /** Memory an Ollama process holds on this GPU. */
  ollama_mb?: number;
  /** Little free VRAM (under 6 GB). */
  low_vram?: boolean;
  warnings?: string[];
}

/** Free and total space of the disk that holds the projects. */
export interface DiskReport {
  free_bytes?: number;
  total_bytes?: number;
  /** Below this the space is low (20 GB, or VERITMO_MIN_FREE_GB). */
  warn_below_bytes?: number;
  /** A warning only: it never prevents a run. */
  low?: boolean;
}

/** The machine's memory (used = total - available). */
export interface RamReport {
  total_bytes: number;
  available_bytes: number;
}

/** The Ollama address in use, where it comes from and whether it is not this machine. */
export interface OllamaSettings {
  host: string;
  source: 'setting' | 'env' | 'default';
  remote: boolean;
  /** The address saved in the settings; '' when none. */
  saved: string;
}

/** The Chrome or Chromium that draws motion graphics. */
export interface BrowserSettings {
  /** The path saved in the settings; '' = search the PATH. */
  saved: string;
  found: boolean;
  path?: string;
  version?: string;
  /** Why none can be used, with how to fix it. */
  error?: string;
}

/** The model that writes the pages of motion graphics and overlays. */
export interface MotionModelSettings {
  /** The model saved in the settings; '' = none. */
  saved: string;
  /** The one used when none is saved (the assistant's). */
  default: string;
}


/** The optional HeartMuLa music service: where an external one is, never its token. */
/** Where a setting's value comes from: saved here, the environment's variable, or the default. */
export type SettingSource = 'setting' | 'env' | 'default';

/** How a music generator runs on this machine: the .NET service or the Python container (Docker). */
export type MusicBackend = 'dotnet' | 'docker';

export interface HeartMulaSettings {
  saved: string;
  token_set: boolean;
  remote: boolean;
  consented: boolean;
  source: SettingSource;
  /** The backend in use; absent from a server that does not choose one (the block then draws nothing about it). */
  backend?: MusicBackend;
  /** Where `backend` comes from: saved here, or the default (`dotnet`). */
  backend_source?: 'setting' | 'default';
}

export interface HeartMulaTestResult {
  ok: boolean;
  host: string;
  remote: boolean;
  version?: string;
  gpu?: string;
  free_mb?: number;
  reason?: string;
  error?: string;
}

/** Why the HeartMuLa generator cannot be used; only the first four are things to install here. */
export type EngineReason = 'no_service' | 'no_weights' | 'no_gpu' | 'unreachable' | 'no_consent' | 'key_rejected' | 'not_running' | 'no_docker' | 'no_image' | 'no_gpu_runtime' | 'no_disk';

/** The lifecycle of the service of a local music generator. */
export interface ContainerState {
  state: 'stopped' | 'starting' | 'running';
  gpu?: number;
  port?: number;
  since?: string;
  /** RAM the container uses; only with `?stats=1`. */
  memory_mb?: number;
  /** Why the last start failed. */
  error?: string;
}

/** What a backend of a generator needs: the .NET service, the Docker engine and its GPU runtime, the image and the weights. */
export type BackendNeed = 'service' | 'weights' | 'docker' | 'image' | 'gpu_runtime';

/** One way of running a generator on this machine and what it lacks. */
export interface BackendStatus {
  available: boolean;
  /** What is lacking, in the order a person fixes it. */
  missing?: BackendNeed[];
  reason?: EngineReason;
  detail?: string;
  /** The disk the missing parts take (approximate). */
  need_bytes?: number;
}

export interface EngineAvailability {
  available: boolean;
  /** For HeartMuLa and DiffRhythm2: what each backend has. */
  backends?: Partial<Record<MusicBackend, BackendStatus>>;
  container?: ContainerState;
  mode?: 'local' | 'external';
  reason?: EngineReason;
  detail?: string;
  missing?: string[];
  version?: string;
}

/** The parts an install fetches or builds. */
export type InstallPartName = 'service' | 'image' | 'weights';

export interface InstallPart {
  part: InstallPartName;
  need_bytes?: number;
  /** The licences the person accepts by confirming (the weights). */
  licenses?: string[];
  /** Only in a job. */
  state?: 'pending' | 'running' | 'done' | 'skipped' | 'failed' | 'cancelled';
  error?: string;
}

/** What an install would do (the answer to an install request without `confirm`). */
export interface InstallPlan {
  engine: string;
  backend: MusicBackend;
  parts: InstallPart[];
  total_bytes: number;
  disk: { path: string; parts: string[]; need_bytes: number; free_bytes: number; sufficient: boolean }[];
  confirm_required: boolean;
}

/** An install that was confirmed: a job. */
export interface InstallJob {
  id: string;
  engine: string;
  backend: MusicBackend;
  state: 'running' | 'done' | 'failed' | 'cancelled';
  parts: InstallPart[];
  error?: string;
  created_at: string;
  finished_at?: string;
}

export interface InstallRequest {
  backend?: MusicBackend;
  parts?: InstallPartName[];
  confirm?: boolean;
}


export interface EnginesResponse {
  engines: Record<string, EngineAvailability>;
}

/** The same for the optional DiffRhythm2 music service. */
export type DiffRhythm2Settings = HeartMulaSettings;

// --- what the language models cost (GET /api/usage and its siblings) --------------

/** What a report or one of its groups adds up. `cost_usd` is `null` when nothing in it has a cost (a remote model with no price); a local model costs 0. */
export interface UsageTotals {
  calls: number;
  /** Includes the cached ones. */
  tokens_in: number;
  tokens_cached: number;
  tokens_out: number;
  duration_ms: number;
  /** Calls whose result was not `ok`. */
  errors: number;
  cost_usd: number | null;
  /** Calls whose tokens are characters / 4 because the provider reported none. */
  estimated_calls: number;
  remote_calls: number;
  local_calls: number;
}

/** One group of a report: what `group` asked (a day, a provider id, a model, a task, a project), with the provider's name for a provider. */
export interface UsageGroup extends UsageTotals {
  key: string;
  label?: string;
}

export interface UsageReport {
  from?: string;
  to?: string;
  group?: string;
  totals: UsageTotals;
  groups: UsageGroup[];
  /** The remote models that were called and have no price. */
  without_price: { model: string; provider_id?: string; calls: number }[];
  /** No call went to a remote provider: everything was free, only tokens and time are worth showing. */
  all_local: boolean;
  /** The date of the price table that ships with the program. */
  prices_as_of: string;
}

/** What a report is narrowed by; each field is optional. Days are `YYYY-MM-DD`, both included. */
export interface UsageQuery {
  from?: string;
  to?: string;
  project?: string;
  provider?: string;
  remote?: boolean;
  model?: string;
  task?: string;
  group?: 'day' | 'provider' | 'model' | 'task' | 'project';
}

/** The price of a model in USD per million tokens. An introductory price says until when (`until`) and what it becomes (`then`). */
export interface UsagePrice {
  provider?: string;
  model: string;
  input: number;
  cached_input?: number;
  output: number;
  as_of?: string;
  source?: string;
  until?: string;
  then?: { input?: number; cached_input?: number; output?: number };
  /** A price the person set. */
  custom?: boolean;
}

export interface UsagePrices {
  as_of: string;
  note?: string;
  /** The table that ships with the program. */
  defaults: UsagePrice[];
  /** What the person set. */
  overrides: UsagePrice[];
  /** What is used. */
  effective: UsagePrice[];
}

/** One page of the prices in use (`GET /api/usage/prices?limit&offset&sort&q`): the page of `effective` with the total, and the table's date, note and whole list of the person's own prices. */
export interface UsagePricesPage {
  items: UsagePrice[];
  total: number;
  prices: UsagePrices;
}

export interface SettingsResponse {
  ollama: OllamaSettings;
  heartmula?: HeartMulaSettings;
  diffrhythm2?: DiffRhythm2Settings;
  remote?: { max_calls: number };
  browser?: BrowserSettings;
  motion_model?: MotionModelSettings;
  /** The model chosen to check ages in the descriptions; null or absent when it is automatic (and on an older server). */
  age_check_model?: AgeModelRef | null;
  /** How the 3D generator runs; an older server sends no block. */
  /** How much each file made from now on carries; an older server sends no block (it is `full`). */
  metadata?: MetadataSetting;
  /** The hosts the person added that the models of an opened file may be downloaded from, besides huggingface.co, hf.co, civitai.com and github.com. An older server sends none. */
  import_hosts?: string[];
  /** Whether Search may ask Hugging Face where a missing file is (`POST /api/import/find`). On when absent: an older server has no switch. */
  import_search?: boolean;
}

/** What a PNG or an MP4 carries of how it was made: everything, the dataset entry and the prompts, the prompts only, or nothing. */
export type MetadataLevel = 'full' | 'dataset' | 'basic' | 'none';

export interface MetadataSetting {
  level: MetadataLevel;
  /** Where the value comes from: saved here (`setting`) or the default (`full`). */
  source?: 'setting' | 'default';
}

/** What this server has of a model a file names. A state of a newer server is kept as text. */
export type RecipeModelState = 'present' | 'missing' | 'unknown' | 'licence' | (string & {});

export interface RecipeModel {
  file: string;
  role?: string;
  state: RecipeModelState;
  /** The catalog entry that installs a `missing` model. */
  catalog_id?: string;
  name?: string;
  /** The id of the licence nobody accepted on this server (state `licence`). */
  licence?: string;
  sha256?: string;
}

/** What a file was made on that is not in it and nobody can download: a song the person brought, which whoever opens the file has to bring (the hash says whether it is the same one). */
export interface RecipeSource {
  /** `song` or, for a lyric video made over the person's own video, `video`; a kind of a newer server is drawn as the text it came with. */
  kind: 'song' | 'video' | (string & {});
  title?: string;
  sha256?: string;
  seconds?: number;
  state: 'bring' | (string & {});
}

/** A picture the file was made from that it does not carry. */
export interface RecipeInput {
  role: string;
  name?: string;
  sha256?: string;
}

/** The answer of `POST /api/import/file`: how a PNG or an MP4 was made and what this server can do with it. It creates nothing. */
export interface FileRecipe {
  source: 'veritmo' | 'comfyui' | (string & {});
  /** What the file is; a kind of a newer server is shown as the text it came with. `piece` is a piece chopped from a song and `workflow` a ComfyUI workflow in the editor format: neither can be made again. */
  kind: 'picture' | 'clip' | 'video' | 'song' | 'model3d' | 'graphic' | 'piece' | 'workflow' | (string & {});
  recipe?: Record<string, unknown>;
  parameters?: string;
  models: RecipeModel[];
  inputs?: RecipeInput[];
  /** A song to bring; absent when the file needs nothing that cannot be downloaded. */
  sources?: RecipeSource[];
  report?: string[];
  differs: boolean;
  /** A scenes.yaml that makes it again; empty when `refused` says why. */
  again?: string;
  refused?: string;
  /** The dataset entry, the `content` of `POST /api/import/preview`. */
  dataset?: string;
  /** The plan to get what the file needs and this server lacks, for an hour; absent when nothing is missing. */
  install_id?: string;
  install?: ImportInstallPlan;
  /** What the server did to `again` for this machine (the paths it gave to the models a ComfyUI graph named, the files of the animation engine it filled), or that the engine is not installed. Shown as written. */
  notes?: string[];
}

/** One thing the plan installs or upgrades. A catalog entry brings its whole set of files; a file outside the catalog has `outside` and the `host` it comes from. */
export interface ImportInstallItem {
  kind: 'model' | 'component' | (string & {});
  action: 'install' | 'upgrade' | (string & {});
  /** The catalog entry or program; empty for a file outside the catalog. */
  id?: string;
  name: string;
  size: number;
  files?: { name: string; sha256?: string; size?: number; url?: string; convert?: string }[];
  /** The licence to accept first (a file outside the catalog: `hf:<owner/repo>`, or `outside:<host>` for a host whose licence cannot be read). */
  licence?: string;
  /** The licence a file outside the catalog is published under, as its page says; shown even when nothing has to be accepted. */
  licence_name?: string;
  licence_url?: string;
  /** What the file is for in the workflow that named it (`lora`, `vae`, `text_encoder`, `diffusion_model`…). */
  role?: string;
  /** The account (`huggingface`, `civitai`) whose key it needs; a model Hugging Face gates needs the key of an account that agreed to its terms. */
  token?: string;
  /** The files of the recipe it gives. */
  for?: string[];
  outside?: boolean;
  host?: string;
  /** There is no hash to check it against. */
  unverified?: boolean;
  hash_from_host?: boolean;
  /** The catalog's file is not byte for byte the one the item was made with. */
  differs?: boolean;
}

/** What cannot be resolved: `drop` asks the person for the file, `none` is refused (a pickled file, a host that is not allowed). */
export interface ImportInstallUnresolved {
  file: string;
  role?: string;
  sha256?: string;
  reason: string;
  action: 'drop' | 'none' | (string & {});
  /** The installed equivalent of the same family (LTX 2.3, MiniMax H3, Wan 2.2) for a checkpoint the plan cannot get; applied only when the person asks (`use` of `POST /api/import/plan`). */
  alternatives?: ImportInstallAlternative[];
}

/** An installed build the person may use in place of a file the plan lacks. `differs` is always true: `note` says what is different. */
export interface ImportInstallAlternative {
  catalog_id: string;
  name: string;
  file: string;
  differs: boolean;
  note?: string;
}

/** A site the search can look on (`sources` of `POST /api/import/find`). */
export type ImportFindSource = 'huggingface' | 'civitai';

/** Where a file the plan lacks may be downloaded from, as Hugging Face or Civitai holds it; the person chooses one and its `url` goes as `urls` of `POST /api/import/plan`. */
export interface ImportSuggestion {
  url: string;
  /** The site it comes from; an older server sends none and it is Hugging Face. */
  source?: ImportFindSource;
  /** Civitai only: the page of the model, where its licence is (the `licence` of such a suggestion only says it is unknown). */
  page?: string;
  /** Civitai only: Checkpoint, LORA… */
  type?: string;
  /** Civitai only: the model is for adults (a server that hides adult content never suggests one). */
  adult?: boolean;
  /** Civitai only: the SHA-256 it publishes; informational, the plan does not check it. */
  sha256?: string;
  /** Civitai only: downloading it needs the person's Civitai key. */
  needs_key?: boolean;
  repo: string;
  /** The publisher's own repository (listed first), not a copy by someone else. */
  official: boolean;
  licence?: string;
  /** Hugging Face gates the repository: a token is needed to download it. */
  gated?: boolean;
  size?: number;
}

/** What `POST /api/import/find` found for one file of the plan; `note` says why the list is empty (nobody has it, no connection, the search is off) or that these are copies. */
export interface ImportNeed {
  file: string;
  role?: string;
  suggestions: ImportSuggestion[];
  note?: string;
}

export interface ImportFindResponse {
  install_id: string;
  needs: ImportNeed[];
}

/** A licence the plan needs: the items that ask for it and, from a server that sends them, the terms to read (`LicenceTerms`), so no catalog entry is needed to show it. */
export interface ImportInstallLicence {
  id: string;
  items: string[];
  terms?: CatalogLicence;
}

export interface ImportInstallPlan {
  install: ImportInstallItem[];
  present?: string[];
  licences?: ImportInstallLicence[];
  tokens?: string[];
  unresolved?: ImportInstallUnresolved[];
  notes?: string[];
  disk_bytes: number;
  free_bytes?: number;
  fits: boolean;
  /** How the result runs on this machine: `yes`, `tight`, `no`; empty when unknown. */
  verdict?: string;
}

/** The body of `POST /api/import/install`: only what the person accepted and confirmed. */
export interface ImportInstallRequest {
  install_id: string;
  accept_licences: string[];
  confirm_urls: string[];
  /** The addresses the person gave for the models the file only names, by file name; absent when none was given. */
  urls?: Record<string, string>;
  client?: string;
}

/** The answer of `POST /api/import/plan`: the plan made again (the same `install_id`) with the addresses given, and what the server did not accept. */
export interface ImportPlanResponse {
  install: ImportInstallPlan;
  install_id: string;
  /** The scenes.yaml with the installed equivalents chosen in `use` (only when `use` was sent and the plan keeps the scenes.yaml). */
  again?: string;
  skipped: { item: string; reason: string }[];
}

export interface ImportInstallResponse {
  downloads: { id: string; item: string }[];
  skipped: { item: string; reason: string }[];
}

/** What the drop of a file kept: the name the recipe gave it and its hash. */
export interface DropResponse {
  name?: string;
  sha256?: string;
  /** The file was given by name: no hash was compared. */
  unverified?: boolean;
}

/** What goes up while a file is dropped on the plan, and the answer. */
export type FileDropEvent = { type: 'progress'; loaded: number; total: number } | { type: 'done'; result: DropResponse };

/** The body of `POST /api/projects/{id}/songs/own`: a song already in the project's `sources/`, with the rights the person confirmed. */
export interface OwnSongRequest {
  /** The name of an MP3 or WAV (or a video, whose audio is taken) uploaded to the project's sources. */
  source: string;
  title: string;
  lyrics?: string;
  instrumental?: boolean;
  vocal_language?: string;
  track_id?: string;
  /** Always `true`, and only from the person's tick: the server refuses anything else. */
  rights_confirmed: true;
  client?: string;
}

/** What the server answers once the run that copies the song has started. */
export interface OwnSongResponse {
  track_id: string;
  variant: number;
  run_id: string;
}


/** A style of the music-in-motion pieces, as the preset list of the lyric-video dialog needs it. */
export interface MotionPresetOption {
  id: string;
  name: string;
}

/** What opening a file reports while it goes up and when the server answers. */
export type FileOpenEvent = { type: 'progress'; loaded: number; total: number } | { type: 'done'; recipe: FileRecipe };

/** The largest file the server opens. */
export const MAX_RECIPE_FILE_BYTES = 512 * 1024 * 1024;


export interface OllamaTestResult {
  ok: boolean;
  host: string;
  remote: boolean;
  version?: string;
  models?: { name: string; vision: boolean }[];
  error?: string;
}

/** The tasks that can be routed to a provider. */
export type RoutingTask = 'assistant' | 'describe_image' | 'describe_video' | 'quality' | 'motion_graphics';

export const ROUTING_TASKS: readonly RoutingTask[] = ['assistant', 'describe_image', 'describe_video', 'quality', 'motion_graphics'];

/** The provider a task runs on. */
export interface RoutedTask {
  provider: string;
  name: string;
  /** The provider is not this machine: what the task sends leaves this computer. */
  remote: boolean;
  /** Sending data to it was acknowledged (always true for a local one). */
  consented: boolean;
  /** The model used for the task; '' when the provider declares none (an Ollama then picks one). */
  model: string;
}

export interface RoutingResponse {
  routing: Record<RoutingTask, RoutedTask>;
  /** The most calls one job may make to a remote provider. */
  max_calls: number;
}

/** What to retry a refused description with: a model at a provider. */
export interface DescribeAlternative {
  provider: string;
  name: string;
  model: string;
}

/** Why a task cannot run now (`GET /api/models/availability`). */
export type UnavailableReason = 'unreachable' | 'no_models' | 'no_vision_model' | 'no_model' | 'no_consent' | 'key_rejected';

export interface TaskAvailability {
  available: boolean;
  provider: { id: string; name: string; type: 'ollama' | 'openai' };
  reason?: UnavailableReason;
}

export interface AvailabilityResponse {
  tasks: Record<RoutingTask, TaskAvailability>;
}

// --- who checks the age (GET /api/assist/age-models) ---------------------

/** A model that checks ages in the descriptions: `provider` empty or `ollama` is the built-in Ollama; an empty `model` is the automatic choice. */
export interface AgeModelRef {
  provider?: string;
  model: string;
}

/** One vision model of some provider. Without `verified_by` it has not passed the age test and cannot be chosen until it does. */
export interface AgeModel {
  provider: string;
  provider_name: string;
  model: string;
  size_bytes?: number;
  installed: boolean;
  /** Whether it can be loaded with the memory free now (always true on another computer). */
  fits: boolean;
  /** On this computer: the automatic choice takes only these. */
  local: boolean;
  verified_by?: 'project' | 'here';
  /** When it was tested here or, for the project's, when the figure was last measured. */
  verified_at?: string;
  /** The server the project's figure was measured with («Ollama 0.40.25»); absent for a test run here. */
  verified_with?: string;
  right?: number;
  of?: number;
  chosen: boolean;
  /** False for a model that may never check an age, whatever a test would say: it is shown off and nothing is asked about it. */
  eligible: boolean;
  /** Why, when `eligible` is false. */
  ineligible_reason?: { es: string; en: string };
}

export type AgeGroup = 'child' | 'teen' | 'drawn' | 'framed' | 'adult' | 'unjudged';

/** The age test, running or finished. */
export interface AgeVerificationJob {
  provider: string;
  model: string;
  state: 'running' | 'done' | 'failed';
  /** Answers so far, out of `total`. */
  done: number;
  total: number;
  /** Why the test could not run (`failed`). */
  error?: string;
  result?: { provider: string; model: string; passed: boolean; groups: { group: AgeGroup; right: number; of: number }[] };
}

export interface AgeModelsResponse {
  models: AgeModel[];
  chosen: AgeModelRef | null;
  /** The test running or run last; null when none has run since the server started. */
  verification: AgeVerificationJob | null;
  /** About how many calls a test makes: said before testing a paid model. */
  verify_calls: number;
}

/** A model provider as the API describes it: never its key, only whether one is saved. */
export interface ProviderInfo {
  id: string;
  name: string;
  type: 'ollama' | 'openai';
  base_url: string;
  text_model: string;
  vision_model: string;
  /** The Ollama of the Ollama setting: always there, not editable here. */
  builtin: boolean;
  remote: boolean;
  key_set: boolean;
  /** Veritmo does not use this provider's address: no task runs on it. */
  blocked?: boolean;
}

/** What POST and PUT /api/providers take. `key`: absent leaves it, '' removes it. */
export interface ProviderInput {
  id?: string;
  name: string;
  type: 'ollama' | 'openai';
  base_url: string;
  text_model?: string;
  vision_model?: string;
  key?: string;
}

export interface ProviderTestResult {
  ok: boolean;
  host: string;
  remote: boolean;
  models?: { name: string; vision?: boolean }[];
  error?: string;
}

/** Whether the server runs in a folder installed by `veritmo setup` and how to open the page that manages that install. */
export interface InstallInfo {
  /** The folder the server runs in holds the record of an install made by `veritmo setup`. */
  managed: boolean;
  /** That folder; absent when it is not managed. */
  dir?: string;
  /** What to type to open the page of the install: always there, for a server used from another machine. */
  command: string;
  /** True only when this request comes from the machine of the server (and not through a proxy). */
  can_open: boolean;
}

// --- the installation (GET /api/install and the uninstall) ------------------------------------------------------------

/** One thing of the install record (a program, a library, a model) or, in `data`, something the person owns. */
export interface InstalledItem {
  /** The key to give in `keys`; absent in `data`. */
  key?: string;
  name?: string;
  kind?: 'archive' | 'file' | 'nuget' | 'model';
  /** Only in `data`: relative to the folder. */
  path?: string;
  size_bytes: number;
  files?: number;
  features?: string[];
}

/** A catalog model found in the folder of models in use. */
export interface FoundModel {
  id: string;
  name: string;
  name_en?: string;
  size_bytes: number;
  /** Only among the incomplete ones: the files that are missing, empty or of another size. */
  missing?: string[];
}

/** What the folder of models in use has that the install record does not own. */
export interface FoundModels {
  dir: string;
  items: FoundModel[];
  incomplete?: FoundModel[];
  others_count: number;
  others_bytes: number;
  partial?: boolean;
  error?: 'no_answer' | 'not_available';
  /** Says the models were not installed by Veritmo and that uninstalling never deletes them. */
  note: { es: string; en: string };
}

export interface InstalledGroup {
  id: 'programs' | 'models' | 'data';
  size_bytes: number;
  items: InstalledItem[];
}

/** What the install record of the server's folder holds; `installed` is false when the server does not run from an install of the setup. */
export interface Installation {
  installed: boolean;
  /** The models that were already in the folder in use, apart from what the install record owns. */
  found?: FoundModels;
  dir?: string;
  mode?: 'native' | 'docker';
  version?: string;
  groups: InstalledGroup[];
  total_bytes: number;
  launchers: string[];
  server: { pid: number };
}

export type UninstallMode = 'all' | 'keep-programs' | 'custom';

export interface UninstallRequest {
  mode: UninstallMode;
  /** Only with `custom`. */
  keys?: string[];
  /** Only with `all`; the removal then needs `confirm_text`. */
  with_data?: boolean;
  /** The removal only: the plan the person confirmed. */
  plan_id?: string;
  confirm_text?: string;
}

export interface UninstallPlan {
  plan_id: string;
  mode: UninstallMode;
  items: string[];
  files: number;
  freed_bytes: number;
  kept: { path: string; why: string }[];
  data: { path: string; size: number }[];
  data_deleted: boolean;
  everything: boolean;
  icons: string[];
  stops_server: boolean;
}

/** What the helper of a removal that stopped the server answers when it ends (the JSON of `last-uninstall.json`). */
export interface UninstallOutcome {
  at: string;
  removed_files: number;
  freed_bytes: number;
  kept: { path: string; why: string }[];
  error?: string;
}

export interface UninstallDone {
  state: 'done';
  removed_files: number;
  freed_bytes: number;
  kept: { path: string; why: string }[];
}

export interface UninstallScheduled {
  state: 'scheduled';
  result_file: string;
}

/** The 409 of a removal whose plan is no longer what the folder holds: the new plan comes with it. */
export interface PlanChangedBody extends ApiErrorBody {
  plan?: UninstallPlan;
}

export interface EnvironmentReport {
  /** Which projects this server shows: censored hides the ones for adults; strict also the ones not reviewed. */
  content_mode?: 'censored' | 'strict' | 'all';
  /** Fixed when the program is built: some controls depend on it. */
  edition?: 'public';
  /** The install this server runs in (absent from an older server). */
  install?: InstallInfo;
  /** The Ollama address in use (no request is made to it). */
  ollama?: Pick<OllamaSettings, 'host' | 'source' | 'remote'>;
  /** Only when the server has a models directory. */
  models_dir?: ModelsDirectory;
  binaries: BinaryStatus[];
  models: AssetEntry[];
  /** The installed files that only retouch models use; they are not among the image `models`. */
  retouch?: AssetEntry[];
  voices: AssetEntry[];
  loras: AssetEntry[];
  /** The GGUF files of models/music (language model, text encoder, synthesis model, VAE). */
  music?: AssetEntry[];
  /** The installed music adapters (LoRAs): one entry per file or folder, with the total size of its files. */
  music_adapters?: AssetEntry[];
  gpus: GpuStatus[];
  gpu_error?: string;
  /** Whether the server has a download key per service (never the value). */
  tokens?: TokenStatus;
  /** Where the key in use comes from; a service is absent when it has no key. */
  token_sources?: TokenSources;
  disk?: DiskReport;
  ram?: RamReport;
  /** The Whisper models of models/whisper (the lyrics reader). */
  transcription?: AssetEntry[];
  /** The two models of the movements written for the figure; empty when they are not installed, absent from an older server. */
  gestures?: AssetEntry[];
  /** Whether a spoken request can be transcribed here (Whisper, its model and ffmpeg). */
  dictation?: { available: boolean; reason?: string };
}

/** `env`: an environment variable (it wins over the file); `file`: saved from the dashboard or by hand. */
export type TokenSource = 'env' | 'file';
export type TokenSources = Partial<Record<'huggingface' | 'civitai', TokenSource>>;

export interface TokenStatus {
  huggingface: boolean;
  civitai: boolean;
}

/** Services whose account key a download can need. */
export type TokenService = 'huggingface';

export interface ImagesManifest {
  project: string;
  mode: string;
  generated_at: string;
  images: ManifestImage[];
}

export interface ManifestImage {
  scene_id: string;
  variant: number;
  effective_seed: number;
  prompt: string;
  negative_prompt: string;
  model: string;
  resolution: [number, number];
  sampler: string;
  steps: number;
  file: string;
}

/** manifest.json of a music project: one entry per exported song variant. */
/**
 * One clip of a mix (`mixes[].clips[]` in scenes.yaml). Its audio is a track
 * of the project (`track`, `variant` 1-based) or a source (`file`); absent
 * numbers mean the default (start 0, gain 1, no fades, the whole file).
 */
export interface MixClip {
  track?: string;
  variant?: number;
  file?: string;
  start?: number;
  gain?: number;
  mute?: boolean;
  fade_in?: number;
  fade_out?: number;
  trim_start?: number;
  trim_end?: number;
}

/** A timeline of clips rendered into one song (`mixes:` in scenes.yaml). */
export interface Mix {
  id: string;
  clips: MixClip[];
  /** Master volume of the whole mix, 0 to 2; absent is 1. */
  gain?: number;
  /** Brings the mix to a standard loudness (-14 LUFS) after the volume. */
  normalize?: boolean;
}

/** `GET /api/projects/{id}/peaks`: a drawing of a file and where it has sound. */
export interface PeaksResponse {
  duration: number;
  buckets: number;
  peaks: number[];
  active: { start: number; end: number } | null;
  /** Where the pulse falls in the file (second of its first beat, under one beat); only when asked with a tempo and the audio has a clear pulse. */
  beat_offset?: number | null;
}

export interface MixManifestEntry {
  id: string;
  file: string;
  audio_seconds: number;
  hash: string;
  clips: MixClip[];
  /** The files the mix read and their hashes; absent in manifests written before this was recorded. */
  inputs?: { file: string; sha256: string }[];
  /** The master settings it was rendered with (absent: 1 and off). */
  gain?: number;
  normalize?: boolean;
  /** Integrated loudness of the rendered file in LUFS, when it could be measured. */
  lufs?: number;
}

export interface MusicManifest {
  project: string;
  mode: string;
  generated_at: string;
  tracks: MusicManifestEntry[];
  /** Present when the project has mixes. */
  mixes?: MixManifestEntry[];
}

export interface MusicManifestEntry {
  track_id: string;
  variant: number;
  effective_seed: number;
  lm_seed?: number;
  use_lm: boolean;
  /** The caption the synthesis received (enriched by the language model when it ran). */
  caption: string;
  lyrics_requested?: string;
  /** What was actually sung. */
  lyrics_sung?: string;
  instrumental?: boolean;
  bpm?: number;
  /** Target length in the request vs the length of the file. */
  duration_seconds?: number;
  audio_seconds?: number;
  keyscale?: string;
  timesignature?: string;
  vocal_language?: string;
  lm_model?: string;
  synth_model: string;
  /** Set when the song transforms another one. */
  task?: MusicTask;
  source?: string;
  reference?: string;
  params: Record<string, unknown>;
  file: string;
  /** Content hash of the song, so a mix can tell it was regenerated. */
  sha256?: string;
  /** The title written in its tags, and the cover picture exported next to it (absent: none). */
  title?: string;
  cover?: string;
  /** What the automatic checks measured in the song; absent when they could not run. */
  check?: MusicCheck;
  /** `own` for a song the person brought (copied as it came: no engine, model, seed or caption); absent for a generated one. */
  origin?: 'own';
}

/** The measurements of a song and the problems found (empty `issues`: all good). */
export interface MusicCheck {
  peak_db?: number;
  lufs?: number;
  issues?: MusicIssue[];
}

/** One problem found in a song; `detail` is a short English text with the measured value. */
export interface MusicIssue {
  code: 'clipping' | 'silence' | 'quiet' | 'loud' | 'duration';
  detail: string;
}

/** POST /api/assist (docs/http-api.md): a prompt for the image generator or for the animation. */
export interface AssistRequest {
  task: 'image' | 'motion' | 'tags' | 'improve';
  text: string;
  /** An installed Ollama model; absent = the server's default. */
  model?: string;
}

/** One chat model installed in Ollama (`GET /api/assist/models`). */
export interface AssistModel {
  name: string;
  size_bytes: number;
  /** Whether it passes the assistant's memory rule with the memory free now. */
  fits: boolean;
}

export interface AssistModelsResponse {
  /** The model a request that names none uses. */
  default: string;
  models: AssistModel[];
}

/** What `POST /api/describe` returns: the prompt of a reference picture or clip. */
export interface DescribeResult {
  prompt: string;
  /** Clips only: a movement prompt of about 25 words; may be missing. */
  motion?: string;
  /** The vision model that described it. */
  model: string;
  /** The id of the provider that described it ('ollama' is the built-in one). */
  provider?: string;
  kind: 'image' | 'video';
  frames: number;
  /** Only when a clip was split: one entry per shot, in order; `prompt` is the first shot's. */
  shots?: DescribeShot[];
}

/** One shot of a split clip. */
export interface DescribeShot {
  start: number;
  end: number;
  prompt: string;
  motion?: string;
}

export interface DescribeModelsResponse {
  /** The vision model a request that names none uses ('' when none is installed). */
  default: string;
  /** The more detailed one, '' when it is not installed. */
  detail: string;
  models: AssistModel[];
}

export interface AssistResponse {
  text: string;
}

/** The music task: a style (English) and lyrics (the description's language); lyrics are empty for an instrumental song. */
export interface MusicAssistRequest {
  task: 'music';
  text: string;
  instrumental?: boolean;
  /** The track's generator: HeartMuLa and DiffRhythm2 also get tags and the section tags they read. */
  generator?: MusicGeneratorName;
  model?: string;
}

/** What POST /api/assist/listen heard of a song that was playing: its kind, never its lyrics. */
export interface ListenResult {
  seconds: number;
  /** The tags LAION-CLAP gave to the sound (only with the method "clap"). */
  heard?: string[];
  language?: string;
  /** Fewer than four words were recognised: it may be instrumental or its voice could not be read. */
  no_words: boolean;
  /** What it sounds like, in plain words, measured on the recording. */
  sound?: string[];
  /** The assistant could not put a genre to it: the style only describes the sound. */
  genre_unknown?: boolean;
  bpm?: number;
  bpm_confidence?: number;
  keyscale?: string;
  key_confidence?: number;
  /** Genre, mood, instruments and voice, in English. */
  style?: string;
  /** What the lyrics are about, in their language; empty without words. */
  theme?: string;
  /** The sentence that asks for a new original song of that kind; empty when the style could not be told. */
  request?: string;
  warnings: string[];
}

/** The engines the run history can be kept in. */
export type DatabaseDriver = 'sqlite' | 'mysql' | 'postgres';

/** A database as the settings report it: never the password. */
export interface DatabaseView {
  driver: DatabaseDriver;
  host?: string;
  port?: number;
  name?: string;
  user?: string;
  password_set: boolean;
}

/** GET /api/settings/database. `saved` is what is saved, `active` what the server started with. */
export interface DatabaseSettings {
  saved: DatabaseView;
  active: DatabaseView;
  restart_required: boolean;
  /** Where `saved` comes from: the settings file, the `MO_DB_*` variables (the default while nothing is saved) or the file. */
  source: SettingSource;
  server_name: string;
  servers: string[];
}

/** What the form sends. A `password` left out keeps the saved one. */
export interface DatabaseRequest {
  driver: DatabaseDriver;
  host?: string;
  port?: number;
  name?: string;
  user?: string;
  password?: string;
  server_name?: string;
}

export interface DatabaseTestResult {
  ok: boolean;
  version?: string;
  /** The database has no tables of the history yet. */
  empty?: boolean;
  error?: string;
}

/** The tools the user runs beside the server whose address is kept in Settings. */
export type MonitoringTool = 'grafana' | 'prometheus' | 'loki' | 'redis';

export interface MonitoringEntry {
  id: MonitoringTool;
  address?: string;
  user?: string;
  secret_set: boolean;
  /** Where the tool comes from: saved here, the `MONITORING_<TOOL>_*` variables or nothing. */
  source: SettingSource;
}

export interface MonitoringRequest {
  address: string;
  user?: string;
  /** Left out, the saved key is kept (when the address and the user are the same). */
  secret?: string;
}

export interface MonitoringTestResult {
  ok: boolean;
  version?: string;
  /** A user and key were given and the tool accepted (or refused) them. */
  authenticated?: boolean;
  error?: string;
}

/** The ways a song is recognised. Whisper reads the lyrics; the other two add what the sound is like. */
export type RecognizeMethod = 'whisper' | 'clap' | 'muq';

/** One method of GET /api/music/recognizers. `reason` and `detail` say why it cannot be used now. */
export interface Recognizer {
  id: RecognizeMethod;
  available: boolean;
  reason?: string;
  detail?: string;
}

export interface SoundTag {
  tag: string;
  score: number;
}

/** What LAION-CLAP heard in a source (POST /api/projects/{id}/recognize). */
export interface RecognizeResult {
  method: RecognizeMethod;
  genre: SoundTag[];
  mood: SoundTag[];
  instrument: SoundTag[];
  /** All the tags in the order they are written: genre, mood, instrument. */
  tags: string[];
}

/** A popular combination of style tags (GET /api/assist/music-tags). */
export interface MusicTagCombo {
  id: string;
  name: string;
  tags: string[];
}

/** The vocabulary of HeartMuLa's style tags (GET /api/assist/music-tags). */
export interface MusicTagCategory {
  id: string;
  tags: string[];
}

export type MusicGeneratorName = 'ace-step' | 'heartmula' | 'diffrhythm2';

/** The lyrics of a source read by Whisper (`POST /api/projects/{id}/transcribe`). */
export interface TranscribeResult {
  language: string;
  /** The language was detected (not given). */
  language_detected: boolean;
  /** How sure the detection is, from 0 to 1 (the mean probability of the winning language); absent when the language was given, and on a server that does not say. */
  language_confidence?: number;
  /** Each language the windows heard with its share, most likely first; present only when the windows disagree, absent when the language was given. */
  language_candidates?: { language: string; share: number }[];
  /** The segments joined by line breaks; empty when the source has no words. */
  text: string;
  segments: { start: number; end: number; text: string }[];
  /** Segments dropped as empty, note-only or repeated more than three times in a row. */
  dropped: number;
  model: string;
}

/** The tempo and key of a source, estimated by the server (`POST /api/projects/{id}/measure`). */
export interface MeasureResult {
  duration: number;
  /** null when there is no clear pulse. */
  bpm: number | null;
  /** The half and the double of the tempo that fall between 60 and 200. */
  bpm_alternatives: number[];
  bpm_confidence: number;
  /** `D minor`; null when there is no clear key. */
  keyscale: string | null;
  key_confidence: number;
}

/** The lyrics-from-transcript task of the assistant. */
export interface SongAssistRequest {
  task: 'lyrics-from-transcript';
  text: string;
  generator?: MusicGeneratorName;
  language?: string;
  hint?: string;
  bpm?: number;
  keyscale?: string;
  picture?: string;
  model?: string;
}

export interface SongAssistResponse extends MusicAssistResponse {
  /** The lyrics have the words of the transcription and nothing else. */
  unchanged_words: boolean;
}

/** What a spoken request said (POST /api/transcribe). */
export interface DictationResult {
  text: string;
  language: string;
  language_detected: boolean;
  /** Seconds of the recording. */
  duration: number;
  model: string;
}

/** Where an estimated time comes from: this machine's history, the catalog's table, or both (POST /api/estimate). */
export type EstimateSource = 'history' | 'table' | 'mixed';

export interface ProjectEstimate {
  seconds: number;
  source: EstimateSource;
  /** The fewest executions behind any figure that comes from the history (absent without history). */
  executions?: number;
  history_phases: number;
  table_phases: number;
  cached_phases: number;
  gpu?: string;
}

export type RequestKind = 'video' | 'image' | 'music';

export interface RequestPlanBody {
  text: string;
  language?: string;
  /** Fixes the kind; the model is then not asked to decide it. */
  kind?: RequestKind;
  generator?: string;
  /** Fixes whether a song has a voice; absent, the model reads it from the text. */
  instrumental?: boolean;
  /** The length of a song, which sets the structure of its lyrics. */
  seconds?: number;
  attachments?: { image?: boolean; video?: boolean; audio?: boolean };
}

/** A free-form request turned into what the generators need (POST /api/assist/request). */
export interface RequestPlan {
  kind: RequestKind;
  kind_source: 'user' | 'model' | 'attachment' | 'default';
  title: string;
  language?: string;
  image_prompt?: string;
  motion_prompt?: string;
  /** The words a video has to say, found in the request; empty when it names none. */
  speech?: string;
  caption?: string;
  lyrics?: string;
  tags?: string;
  instrumental: boolean;
  seconds?: number;
  warnings: string[];
}

export interface MusicAssistResponse {
  text: string;
  caption: string;
  lyrics: string;
  /** Style tags, normalised; only for HeartMuLa and DiffRhythm2, and absent when the model gave none. */
  tags?: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    /** Why it cannot be done, as a code (`model_missing`, `no_weights`, `not_running`...). */
    reason?: string;
    /** describe_refused: the provider that refused. */
    provider?: string;
    /** describe_refused: what to retry with, a model at a provider each. */
    alternatives?: DescribeAlternative[];
  };
}

// --- assets and downloads (docs/http-api.md, model-management) -----------

export type AssetKind = 'model' | 'voice' | 'lora' | 'video' | 'music' | 'adapter' | 'heartmula' | 'diffrhythm2' | 'transcription' | 'gesture';

export interface AssetEntry {
  name: string;
  size: number;
  /** The catalog entry the file belongs to; absent for a file of the person's own. */
  catalog_id?: string;
  /** In a package kind (HeartMuLa, DiffRhythm2): the entry the file is part of when it is not the one that says the state; those carry no `fit`, the first file of the package does. */
  part_of?: string;
  /** What the model does on this machine (`ModelFit`); an own file comes with `unknown`. */
  fit?: ModelFit;
  /** The licence terms where an acceptance is asked (`accepted` false until the person accepts it). */
  licence?: CatalogLicence;
}

/** A text in both languages, as the server sends the ones the page does not translate. */
export interface BothLanguages {
  es?: string;
  en?: string;
}

export interface AssetKindListing {
  kind: AssetKind;
  dir: string;
  extensions: string[];
  /** Server-side caveat for the kind (LoRA is stored but not applied). */
  note?: string;
  /** The same caveat in both languages (`en` is `note`). */
  note_text?: BothLanguages;
  assets: AssetEntry[];
}

export interface CatalogTiming {
  seconds: number;
  resolution: string;
  steps: number;
  /** Clips only. */
  frames?: number;
  /** The same with the entry's turbo LoRA (MiniMax H3). */
  turbo_seconds?: number;
  turbo_steps?: number;
  /** Timed on the reference machine (true) or an estimate (false). */
  measured: boolean;
}

export interface CatalogEntry {
  id: string;
  /** Made for adult content: a project that uses it is labelled adult; a server that hides adult projects does not list it. */
  adult?: boolean;
  kind: AssetKind;
  name: string;
  description: string;
  /** A sensible first install for newcomers. */
  starter?: boolean;
  size_bytes: number;
  /** Rough minimum GPU memory (estimate, or measured for video); absent for voices and LoRAs. */
  vram_mb?: number;
  /** Minimum system RAM (GB) the bundle needs to run; absent when it is not a constraint. */
  min_ram_gb?: number;
  /** A measured way to run on a card with less memory than `vram_mb`: at this resolution it peaks at `vram_mb` of its own. */
  low_vram?: { vram_mb: number; resolution: string };
  /** `role` names a file in a multi-file bundle (video: model, text_encoder, vae; music: lm, text_encoder, dit, vae). */
  files: { name: string; role?: string; url: string }[];
  installed: boolean;
  /** Some of the entry's files are there but not all, or with another size: it does not count as installed. */
  incomplete?: boolean;
  missing_files?: string[];
  /** What the model does on this machine. */
  fit?: ModelFit;
  /** Service whose account key the files need (`civitai`, `huggingface`); absent when none. */
  requires_token?: string;
  /** Settings measured to work with the model; a missing field means no recommendation. */
  preset?: CatalogPreset;
  /** Advice about the prompt the model needs (display only; never inserted into a prompt). */
  prompt_hint?: string;
  /** English texts of an entry written in Spanish; the dashboard shows them in English. */
  name_en?: string;
  description_en?: string;
  prompt_hint_en?: string;
  /** Whether the license allows commercial use: `yes`, `conditions` (read the note), `no` or `unknown`. */
  commercial?: 'yes' | 'conditions' | 'no' | 'unknown';
  license?: string;
  commercial_note?: string;
  commercial_note_en?: string;
  /** What an image model is good for (`photo`, `anime`, `general`). */
  styles?: string[];
  /** An editing model (FLUX.1 Kontext): it edits a given picture by instruction; it is not a generation model. */
  edit?: boolean;
  /** Order among the models of a style; lower is preferred. */
  style_rank?: number;
  /** How long one picture or clip takes on the reference machine (RTX 5060 Ti 16 GB), at these settings. */
  timing?: CatalogTiming;
  /** Where a Wan bundle sits on the quality scale (`low`, `medium`, `high`). */
  quality?: string;
  /** The family of an editing model the server names (`ideogram4`); absent for Kontext and Qwen, and for an older server. */
  family?: string;
  /** The `id` of the licence the person must accept before this entry is downloaded (`ideogram-non-commercial`). */
  licence_id?: string;
  /** The licence as a client shows it above the confirm button (`LicenceTerms`); `accepted` is true once the server has the acceptance. */
  licence?: CatalogLicence;
  /** The model is never used for anything labelled for adults (Krea 2 and its fine-tunes); the server sends it on the entry. */
  no_adult?: boolean;
  /**
   * Set by the client, not the server: why the server's generation options say this installed entry cannot run now (Ideogram without its
   * second build of sd, or on a card under 12 GB). Present means the entry is not offered for Retouch.
   */
  unavailable_reason?: string;
}

/** An image model of `GET /api/generation/options`; of it the client reads whether it can run now (`available`, `reason`) and its `family`. */
export interface GenerationImageModel {
  /** The id of the catalog entry it comes from (the real server's Ideogram is `image-edit-ideogram-4-6-q4`). */
  id: string;
  available: boolean;
  reason?: string;
  family?: string;
  /** Never used for anything labelled for adults (Krea 2 and its fine-tunes, Ideogram 4.6); the options list it all the same. */
  no_adult?: boolean;
  default?: boolean;
  /** How the model is called for the person. */
  name?: string;
  /** Whether it draws from a text alone (every model of the real server does; absent means it does). */
  text_to_image?: boolean;
  /** What the model does on this machine; its `id` is the catalog's. */
  fit?: ModelFit;
}

/** `POST /api/pictures`: a picture drawn from a text, with no project and no picture to start from. Without `model` the server's default is used; without a size, the model's own. */
export interface PictureRequest {
  prompt: string;
  model?: string;
  negative_prompt?: string;
  seed?: number;
  /** Both or neither; the server brings them to the multiple the model takes and says the size really used in the answer's `request`. */
  width?: number;
  height?: number;
  variants?: number;
  adult?: boolean;
  client?: string;
}

/** One picture of a finished image edit: its address is read-only. */
export interface ImageEditResult {
  variant: number;
  seed: number;
  image: string;
}

/** An image edit as `GET /api/image-edits/{id}` answers it, and the answer of `POST /api/pictures` (a picture drawn from a text is followed as one). */
export interface ImageEditView {
  id: string;
  state: 'queued' | 'running' | 'done' | 'failed' | 'cancelled' | (string & {});
  progress: number;
  request: { model?: string; prompt?: string; width?: number; height?: number; seed?: number; variants?: number } & Record<string, unknown>;
  client: string;
  results?: ImageEditResult[];
  error?: string;
}

/** A licence a catalog entry carries (`LicenceTerms`): shown above the button that confirms the download. */
export interface CatalogLicence {
  id?: string;
  name?: string;
  url?: string;
  summary?: string;
  commercial?: 'yes' | 'conditions' | 'no' | 'unknown';
  accepted?: boolean;
  /** The version of the licence text (its date); recorded with the acceptance. */
  version?: string;
  /** Where the licence applies, for one that limits it (MiniMax H3's excludes the EU, the UK, South Korea and the US). */
  territory?: string;
  /** The acceptable-use policy that comes with the licence, and where it is. */
  policy?: string;
  policy_url?: string;
  /** How a person where the licence does not apply can ask the licensor for one; it may end with an address. */
  request?: string;
}

export interface CatalogPreset {
  steps?: number;
  cfg_scale?: number;
  resolution?: string;
}

export type DownloadState = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';

export interface DownloadRecord {
  id: string;
  state: DownloadState;
  kind: AssetKind;
  name: string;
  files: string[];
  /** `catalog:<id>`, `hf:<repo>/<file>` or the URL. */
  source: string;
  bytes: number;
  total?: number;
  error?: string;
  created_at: string;
  finished_at?: string;
}

export interface DownloadRequest {
  kind?: AssetKind;
  id?: string;
  url?: string;
  repo?: string;
  file?: string;
  revision?: string;
  name?: string;
  overwrite?: boolean;
  /** The `licence.id` of the catalog entry, sent only after the person agreed to that licence. */
  accept_licence?: string;
}

export interface DownloadProgressPayload {
  id: string;
  bytes: number;
  /** 0 when the remote did not announce a size. */
  total: number;
}

export interface DownloadStatePayload {
  id: string;
  state: DownloadState;
  error?: string;
}


// --- statistics and run resources ---------------------------------------------

export interface StatsGroup {
  /** Project id, or GPU index (empty for runs without a pinned GPU). */
  name: string;
  runs: number;
  seconds: number;
  success_rate?: number;
  /** GPU rows only; absent when none of their runs has resource samples. */
  peak_vram_pct?: number;
  mean_peak_vram_pct?: number;
  sampled_runs?: number;
}

export interface StatsPhase {
  phase: string;
  executions: number;
  reused: number;
  total_seconds: number;
  mean_seconds?: number;
  p95_seconds?: number;
}

export interface StatsRunPoint {
  id: string;
  project: string;
  state: RunState;
  created_at: string;
  seconds: number;
  result_available?: boolean;
  /** The kind of the run's project (video, images or music); absent when the project is gone. */
  mode?: string;
}

export interface StatsResult {
  period: { since: string; until: string };
  project?: string;
  mode?: string;
  totals: {
    runs: number;
    by_state: Partial<Record<RunState, number>>;
    success_rate?: number;
    total_seconds: number;
    queue_wait_mean_seconds?: number;
  };
  duration: { runs: number; mean_seconds?: number; median_seconds?: number; p95_seconds?: number; total_seconds: number };
  by_day: { date: string; succeeded: number; failed: number; other: number; seconds: number }[];
  phases: StatsPhase[];
  cache: { executed: number; reused: number; reuse_share?: number };
  by_project: StatsGroup[];
  by_gpu: StatsGroup[];
  /** The runs by the kind of their project; the empty name is a project that no longer exists. */
  by_mode?: StatsGroup[];
  /** The runs by who asked for them: a generation panel's name, `unknown` or `embedded` (the normal projects). */
  by_client?: StatsGroup[];
  run_durations: StatsRunPoint[];
  slowest: StatsRunPoint[];
}

export interface StatsQuery {
  project?: string;
  /** Only the runs of projects of these kinds (comma separated: video, images, music). */
  mode?: string;
  /** Only the runs of projects made on the desktop or by the Create page (comma separated: desktop, mobile). */
  origin?: string;
  /** Only the runs made by these servers (comma separated names). */
  server?: string;
  /** Only the runs asked for by these clients (comma separated names). */
  client?: string;
  since?: string;
  until?: string;
}

export interface ResourcePoint {
  t_ms: number;
  used_mb: number;
  util_pct?: number;
}

/** What the sampler recorded while a run was active. VRAM is that of the whole GPU, not of the run. */
export interface RunResources {
  interval_ms: number;
  truncated: boolean;
  gpus: { index: number; total_mb: number; samples: ResourcePoint[] }[];
  ram: { total_mb: number; samples: ResourcePoint[] };
  peaks: { vram: { gpu: number; mb: number; pct: number }[]; ram: { mb: number; pct: number } | null };
}

// --- project review ------------------------------------------------------------

export type ReviewState = 'analyzing' | 'ready' | 'failed';
export type FindingStatus = 'pending' | 'running' | 'done' | 'failed' | 'skipped';
export type FixKind = 'trim' | 'reseed' | 'motion_prompt' | 'prompt';

/** How a finding is fixed: the kind and the parameter it needs. */
export interface Fix {
  kind: FixKind;
  /** trim: `seconds`; reseed: `seed`; motion_prompt: `motion_prompt`; prompt: `prompt`. */
  params?: Record<string, string | number>;
}

/** One analysis of a project's animated clips. */
export interface Review {
  id: string;
  project: string;
  state: ReviewState;
  /** The vision model used; empty when only colour and sharpness were measured. */
  model?: string;
  total: number;
  done: number;
  notes?: string;
  error?: string;
  created_at: string;
  finished_at?: string;
}

export interface ReviewSummary extends Review {
  findings: number;
  pending: number;
}

/** One thing noticed in a scene, with the fix proposed for it (also the task that applies it). */
export interface Finding {
  id: string;
  review_id: string;
  scene: string;
  /** deformation, color_drift, blur, or observation (the user's own). */
  kind: string;
  source: 'auto' | 'manual';
  from_seconds: number;
  severity: number;
  description: string;
  has_frame: boolean;
  fix: Fix;
  status: FindingStatus;
  run_id?: string;
  message?: string;
  created_at: string;
}

export interface ReviewDetail {
  review: Review;
  findings: Finding[];
}

export interface FindingRequest {
  scene?: string;
  from_seconds?: number;
  severity?: number;
  description?: string;
  fix?: Fix;
  skipped?: boolean;
}

export interface ReviewTasksResult {
  started: { finding_id: string; run_id: string }[];
  skipped: { finding_id: string; reason: string }[];
}

export interface ReviewsDeleteRequest {
  ids?: string[];
  project?: string;
  /** RFC 3339. */
  before?: string;
}

// --- storage ---------------------------------------------------------------------

export type StoragePartId = 'cache' | 'leftovers' | 'clips' | 'animations' | 'final' | 'sources' | 'reviews' | 'backups';

/** One part of a project's storage (GET /api/projects/{id}/storage). */
export interface StoragePart {
  id: StoragePartId;
  bytes: number;
  files: number;
  /** false for the results (final) and the inputs (sources). */
  cleanable: boolean;
}

export interface ProjectStorage {
  parts: StoragePart[];
  total_bytes: number;
}

/** The size of every project and the disk that holds them (GET /api/storage). */
export interface StorageOverview {
  projects: { id: string; total_bytes: number; client?: string; kind?: ProjectKind }[];
  disk: DiskReport;
  /** Only when the server keeps the projects in a media directory: its absolute path and the free space of its disk. */
  media?: MediaDirectory;
  /** Only when the server has a models directory: its path, whether it is usable and the free space of its disk. */
  models?: ModelsDirectory;
}

/** The models directory of the server (`models/` links to it); it may be on another disk that is not mounted. */
export interface ModelsDirectory {
  /** Absolute path, as the server sees it; the space is read on every request. */
  dir: string;
  /** False when its disk is not mounted: nothing can be installed (it is not the same as having no models). */
  available: boolean;
  /** `models/` leads to it; false with `available` true means `veritmo models migrate` is missing. */
  linked: boolean;
  /** Why it is not available, or what is missing. */
  reason?: string;
  disk?: DiskReport;
}

/** The media directory of the server: where whole projects live, possibly on another disk. */
export interface MediaDirectory {
  /** Absolute path, as the server sees it; read on every request, so `disk` is what is left now. */
  dir: string;
  disk: DiskReport;
  projects: { id: string; folder: string }[];
}

export interface StorageCleanResult {
  freed_bytes: number;
  cleaned: Record<string, number>;
}

// --- project package (full export / import) -----------------------------------------------

/** One file a project needs, as the recipe lists it (and whether this machine has it). */
export interface RecipeFile {
  key: string;
  label: string;
  path: string;
  name: string;
  size_bytes?: number;
  catalog_id?: string;
  catalog_name?: string;
  url?: string;
  requires_token?: string;
  installed: boolean;
}

/** The catalog's recommended settings of a model, compared with what the project uses. */
export interface RecipePreset {
  for: string;
  catalog_id: string;
  catalog_name: string;
  recommended: CatalogPreset;
  used: CatalogPreset;
  matches: boolean;
  differences?: string[];
}

export interface RecipeAnimate {
  engine: string;
  resolution: string;
  frames: number;
  fps: number;
  steps: number;
  cfg_scale?: number;
  turbo_lora?: boolean;
}

export interface Recipe {
  format: number;
  project: string;
  mode: string;
  exported_at: string;
  settings: {
    resolution?: string;
    sampler?: string;
    steps?: number;
    cfg_scale?: number;
    fps?: number;
    animate?: RecipeAnimate;
    music?: { inference_steps?: number; output_format?: string };
  };
  presets?: RecipePreset[];
  files: RecipeFile[];
}

/** A catalog entry with files missing on this machine: installing it by its id brings them. */
export interface PackageInstallGroup {
  catalog_id: string;
  name: string;
  size_bytes: number;
  missing: string[];
  total_files: number;
  requires_token?: string;
}

export interface PackageReport {
  project: string;
  suggested_id: string;
  id_taken: boolean;
  mode: string;
  scenes: number;
  tracks: number;
  sources: number;
  recipe: Recipe;
  install: PackageInstallGroup[] | null;
  unknown: string[] | null;
  /** What the project's own validation says once its sources are in place (a file the package does not carry...). */
  problems: string[] | null;
  ready: boolean;
}

export interface PackageConfirmResult {
  id: string;
  ready: boolean;
  install: PackageInstallGroup[] | null;
  unknown: string[] | null;
  problems?: string[] | null;
}

// --- videoclip -----------------------------------------------------------------------------

/** A shot of the music video of a song: what it covers, how the camera moves and the picture to make. */
export interface VideoclipShot {
  id: string;
  section: string;
  start: number;
  seconds: number;
  /** The length of the scene: the crossfade eats the end of every one but the last, so the video ends where the song does. */
  duration: number;
  lines?: string[];
  motion: string;
  intensity: number;
  prompt: string;
}

export interface VideoclipPlan {
  title: string;
  caption: string;
  audio_file: string;
  audio_seconds: number;
  transition_seconds: number;
  subject_prompt: string;
  used_ai: boolean;
  warnings?: string[];
  /** The lyrics sections, and how many of the cuts between them were moved to a change of the song's loudness. */
  sections?: number;
  aligned_cuts?: number;
  shots: VideoclipShot[];
}

export interface VideoclipPlanRequest {
  track_id: string;
  variant?: number;
  shot_seconds?: number;
  transition_seconds?: number;
  ai?: boolean;
  model?: string;
}

// --- song library ----------------------------------------------------------------

/** One exported song of a music project; `key` is `project/track/seed`, the same identity favorites use. */
export interface LibrarySong {
  key: string;
  project: string;
  track_id: string;
  /** The track this is a separated part of (drums, bass…); absent for a song. */
  part_of?: string;
  stem?: string;
  variant: number;
  seed: number;
  title: string;
  caption?: string;
  lyrics?: string;
  instrumental?: boolean;
  bpm?: number;
  keyscale?: string;
  vocal_language?: string;
  audio_seconds?: number;
  /** The audio, relative to its project. */
  file: string;
  cover?: string;
  favorite?: boolean;
  /** What made the song: ACE-Step, HeartMuLa or DiffRhythm2; empty for a song the person brought (`origin: 'own'`). */
  generator?: 'ace-step' | 'heartmula' | 'diffrhythm2' | '';
  /** `own` for a song the person brought; absent for a generated one. */
  origin?: 'own';
  generated_at?: string;
  /** Its stars, 1 to 5; absent when it has none. */
  rating?: number;
  /** The length of the audio as the song map reads it, to the millisecond; absent when it cannot be measured. */
  duration?: number;
  /** Who made the project of the song (a client name, `embedded` or `unknown`). */
  client?: string;
}

export interface LibraryPlaylist {
  id: string;
  name: string;
  /** Song keys, in play order. */
  songs: string[];
}

/** What `GET /api/library/songs` is asked: a page, an order, a text and the filters. Every field is optional. */
export interface LibrarySongsQuery {
  limit?: number;
  offset?: number;
  /** `created_at` (the default, newest first), `title`, `rating` or `duration`; a `-` before it reverses the order. */
  sort?: string;
  q?: string;
  project?: string;
  /** Only the songs this generator made (`ace-step`, `heartmula` or `diffrhythm2`). */
  generator?: string;
  min_rating?: number;
  favorite?: boolean;
  playlist?: string;
  /** `false` leaves out the separated parts of songs (the ones with `part_of`). */
  parts?: 'true' | 'false';
}

/** A page of songs and how many match in all (`X-Total-Count`). */
export interface LibrarySongsPage {
  items: LibrarySong[];
  total: number;
}

/** A playlist as `GET /api/library/playlists` lists it: how many songs it has, not which. */
export interface LibraryPlaylistSummary {
  id: string;
  name: string;
  songs: number;
}

/** What a rescan of the library found. */
export interface RescanResult {
  added: number;
  updated: number;
  removed: number;
}


/** One part of `GET /api/music-motion/catalog` as the server writes it. */
export interface MotionCatalogPartJson {
  name: string;
  description: string;
  levels: string[];
  cost_ms: number;
  manual?: boolean;
  params: { name: string; type: 'string' | 'int' | 'number' | 'bool' | 'enum'; default: string; description?: string; min?: number; max?: number; max_length?: number; options?: string[] }[];
}

/** `GET /api/music-motion/catalog`: only what the editor reads of it. */
export interface MotionCatalogJson {
  parts: MotionCatalogPartJson[];
  fonts?: string[];
  modes?: string[];
}

// --- the data of the server (GET /api/data/status, POST /api/data/import, POST /api/data/legacy/clean) -----------------

export type DataEngine = 'sqlite' | 'mysql' | 'postgres';

export interface DataMigration {
  id: string;
  applied_at: string;
}

export interface DataTableRows {
  name: string;
  rows: number;
}

/** A file an import left out, with the reason. */
export interface DataSkippedFile {
  path: string;
  reason: string;
}

/** What one import of an entity did. A `failed` one was undone and says why in `error`. */
export interface DataImportRecord {
  entity: string;
  state: 'done' | 'failed';
  /** Rows created from files. */
  created: number;
  /** Rows that were already there and were left as they are. */
  existing: number;
  skipped: DataSkippedFile[];
  error?: string;
  started_at: string;
  finished_at?: string;
}

/** The state files an entity left behind on disk. */
export interface DataLegacyFiles {
  entity: string;
  files: number;
  bytes: number;
}

export interface DataStatus {
  engine: DataEngine;
  migrations: { applied: DataMigration[]; pending: string[] };
  tables: DataTableRows[];
  imports: DataImportRecord[];
  legacy_files: DataLegacyFiles[];
}

/** POST /api/data/import: without `entity`, every entity not imported yet; with it, that one again. */
export interface DataImportRequest {
  entity?: string;
}

export interface DataImportAnswer {
  imports: DataImportRecord[];
}

export interface DataCleanAnswer {
  cleaned: { entity: string; deleted: number; bytes: number }[];
}

// --- 3D model library (docs/MODEL_LIBRARY.md) ------------------------------------------------------------

/** A pack of 3D models as the server lists it (the list that ships with it, and the ones imported). */
export interface ModelPackInfo {
  id: string;
  name: string;
  author: string;
  licence: string;
  attribution: boolean;
  source: 'catalog' | 'user' | 'generated';
  page?: string;
  version?: string;
  size_bytes: number;
  description?: string;
  tags: string[];
  state: 'available' | 'installing' | 'installed' | 'failed';
  error?: string;
  progress?: { done: number; total: number };
  models: number;
  skipped?: { file?: string; reason?: string }[];
}

/** A model of an installed pack. */
export interface LibraryModelInfo {
  id: string;
  pack: string;
  name: string;
  tags: string[];
  clips: string[];
  triangles: number;
  needs: string[];
  licence: string;
  author: string;
  attribution: boolean;
  /** Only a generated model has the fields below (`source` is on every one). */
  source?: 'catalog' | 'user' | 'generated';
  prompt?: string;
  engine?: string;
  engine_version?: string;
  generated_at?: string;
  project?: string;
  entry?: string;
  adult?: boolean;
}

/** The query of the catalog of models. */
export interface LibraryModelsQuery {
  pack?: string;
  q?: string;
  tag?: string;
  has_clips?: boolean;
  source?: string;
  engine?: string;
  project?: string;
  limit?: number;
  offset?: number;
}

/** Whether an engine that makes 3D models can be used now and, if not, why (`EngineAvailability`). */
export interface ModelEngineInfo {
  available: boolean;
  mode?: 'local' | 'external';
  reason?: string;
  detail?: string;
  missing?: string[];
  version?: string;
  container?: { state: 'stopped' | 'starting' | 'running'; error?: string };
  /** What each way of running the engine (`dotnet`, `docker`) has and lacks. */
  backends?: Record<string, ModelBackendInfo>;
}

/** One way of running an engine and what it lacks (`BackendStatus`). */
export interface ModelBackendInfo {
  available: boolean;
  missing?: string[];
  reason?: string;
  detail?: string;
  need_bytes?: number;
}





/** What copying a model of the library into a project or a piece answers. */
export interface ModelCopyResult {
  name: string;
  pictures: string[];
}

// --- where the models and the projects are kept (GET /api/folders) ----------

export type FolderRole = 'models' | 'media';
export type FolderSource = 'choice' | 'flag' | 'env' | 'user-file' | 'install' | 'default';
export type FolderMode = 'use' | 'copy';
export type FolderProblemCode = 'not_found' | 'not_a_folder' | 'not_writable' | 'not_mounted' | 'no_answer';
/** The warnings a person may accept, by code. */
export type FolderAccept = 'foreign_files' | 'missing_projects' | 'created_since' | 'references' | 'in_use_by_other' | 'conflicting_files' | 'not_copied' | 'container_disk';
export type FolderJobState = 'checking' | 'waiting' | 'copying' | 'verifying' | 'switching' | 'restart-pending' | 'done' | 'failed' | 'cancelled' | 'interrupted';

/** Another installation that uses the same folder. */
export interface FolderUser {
  host: string;
  install_dir: string;
  last_seen: string;
}

/** What the last change left behind: it is never deleted by the change. */
export interface OldFolder {
  dir: string;
  bytes: number;
  files?: number;
  verified: boolean;
  can_delete: boolean;
  blockers?: ('not_verified' | 'job_running' | 'references' | 'shared' | 'in_use' | 'not_copied' | 'removing')[];
  references?: number;
  shared_by?: FolderUser[];
  /** Present while the old folder is being deleted: it reads what it deletes and compares it with its copy, so it takes a while. */
  removal?: FolderRemoval;
}

/** The deletion of an old folder: a job in the background that goes on whoever asked, so closing the page does not cut it. */
export interface FolderRemoval {
  role: FolderRole;
  state: 'running' | 'done' | 'failed' | 'cancelled' | 'interrupted';
  /** While it runs: it reads each file against its copy (`checking`), then deletes. */
  phase?: 'checking' | 'deleting';
  files_total: number;
  /** Files looked at. */
  files_done: number;
  bytes_total: number;
  bytes_done: number;
  current_file?: string;
  /** Deleted so far, with what a cut run deleted before. */
  removed_files: number;
  removed_bytes: number;
  /** What stayed in the old folder and why (a few names). */
  left: string[];
  left_more?: number;
  /** Cut, interrupted or failed: asking again goes on. */
  can_resume: boolean;
  error?: { code?: string; message?: string };
  started_at?: string;
  updated_at?: string;
}

export interface Folder {
  role: FolderRole;
  dir: string;
  source: FolderSource;
  /** Fixed from outside: the change is refused. */
  locked: boolean;
  locked_by?: string;
  layout?: 'inside' | 'links' | 'whole';
  available: boolean;
  /** Why it is not available (in English). */
  problem?: string;
  problem_code?: FolderProblemCode;
  network?: boolean;
  free_bytes?: number;
  total_bytes?: number;
  used_bytes?: number;
  shared_by?: FolderUser[];
  previous?: string;
  old_folder?: OldFolder;
}

export interface FolderReference {
  where: string;
  count: number;
  example?: string;
}

export interface FolderJob {
  id: string;
  role: FolderRole;
  from: string;
  to: string;
  mode: FolderMode;
  state: FolderJobState;
  files_total?: number;
  files_done?: number;
  bytes_total?: number;
  bytes_done?: number;
  rate_bytes_per_second?: number;
  eta_seconds?: number;
  current_file?: string;
  verified: boolean;
  /** Nothing writes in the projects now. */
  writes_blocked?: boolean;
  can_resume?: boolean;
  started_at?: string;
  updated_at?: string;
  error?: { code?: string; message?: string };
  /** Of `use` on the projects: the projects the database knows that are not in the new folder. */
  missing_projects?: string[];
  references?: FolderReference[];
  /** What the person has in the old folder that was not copied (a few names). */
  left_in_old?: string[];
  /** Of a change that stopped with `error.code` `conflicting_files`: up to 10 files of the destination with the name of one to be copied and other content. */
  conflicts?: string[];
  /** The links that lead nowhere that were left out of the copy (the person accepted them). */
  not_copied?: string[];
}

export interface FolderRestart {
  /** A change is switched and the server has not restarted: no runs and no downloads until then. */
  pending: boolean;
  how: 'none' | 'automatic' | 'manual';
  text?: { es?: string; en?: string };
  command?: string;
}

export interface FoldersResponse {
  folders: Folder[];
  locked: boolean;
  locked_by?: string;
  job?: FolderJob;
  restart: FolderRestart;
  /** `lxc`, `docker` or another manager's name when the server runs in a container. */
  container?: string;
  /** The last deletion of an old folder: it stays after the folder is gone, until the next change. */
  removal?: FolderRemoval;
  /** `folders-choice.json` cannot be read (`code` `choice_unreadable`, `detail.command` the file): the server holds every write until the folders are chosen again. */
  choice_problem?: FolderProblem;
  /** What the last start did not link or set aside (`link_note`), with the parts to word it. */
  notes?: FolderProblem[];
}

export interface FolderProblem {
  /** A refusal or a warning by code: the screen says it in its own words. */
  code: string;
  /** In English. */
  message: string;
  detail?: FolderProblemDetail;
}

export interface FolderProblemDetail {
  needed_bytes?: number;
  free_bytes?: number;
  other?: string;
  count?: number;
  examples?: string[];
  /** Only what is pasted in a terminal, with `<markers>` for what only the person knows (`not_visible_in_container`); `not_mounted` has none. */
  command?: string;
  /** With the command: the kind of container, `lxc` or `docker`. */
  container?: string;
  /** Where the command is run: `host` is the machine that holds the container. */
  run_on?: 'host' | 'inside';
  /** A file or folder the problem is about when that is not a command (the file of `choice_unreadable`; the mount point of a disk that is not mounted). */
  path?: string;
  /** Where the server will see the folder inside the container (the `mp=` of the command). */
  mount_at?: string;
  /** What has to be changed. */
  change?: 'mount_point' | 'bind_mount' | 'mount_disk';
  /** The names of the `<markers>` of `command` the person replaces (`CTID`, `N`, `host-path`). */
  fill_in?: string[];
  /** `old_stays`: whose old folder stays (`other` is its path) and what it holds. */
  role?: FolderRole;
  bytes?: number;
  files?: number;
  /** A note of the start (`link_note`): why the folder of the install was not linked, which one, where its link would lead, where it leads now, and the first file the destination lacks. */
  reason?: 'not_whole' | 'real_folder' | 'leads_elsewhere' | 'error';
  folder?: string;
  target?: string;
  current?: string;
  first_missing?: string;
}

/** What a model does on THIS machine: `unknown` is never `ready`. */
export type ModelFitStatus = 'ready' | 'tight' | 'unfit' | 'unknown';

export interface ModelFitReason {
  code: string;
  severity: 'blocks' | 'warn' | 'info';
  text: { es: string; en: string };
  detail?: Record<string, unknown>;
}

export interface ModelFit {
  status: ModelFitStatus;
  reasons: ModelFitReason[];
}

/** What the models of a folder do on this machine, counted, with the detail. */
export interface ModelsSummary {
  total: number;
  ready: number;
  tight: number;
  need_program: number;
  incomplete: number;
  unfit: number;
  unknown: number;
  /** Files that belong to no model of the catalog. */
  others: number;
  text: { es: string; en: string };
  items: { id: string; name: string; name_en?: string; fit: ModelFit }[];
}

export interface FolderVerdict {
  ok: boolean;
  dir: string;
  problems: FolderProblem[];
  warnings: FolderProblem[];
  /** What the copy would still write: what is already there, equal to its source, is not counted. */
  needed_bytes?: number;
  /** All the copy would hold in the folder (`needed_bytes` + `already_bytes`). */
  total_bytes?: number;
  /** What is in the folder already, with the size and the time of its source. */
  already_bytes?: number;
  free_bytes?: number;
  same_disk?: boolean;
  network?: boolean;
  layout?: 'links' | 'whole';
  verify_seconds?: number;
  container?: string;
  /** Only for the models folder, and only if it holds models: what they do on this machine. A warning, it never refuses the folder. */
  models_summary?: ModelsSummary;
}

export interface FolderCheckRequest {
  role: FolderRole;
  dir: string;
  mode: FolderMode;
}

export interface FolderChangeRequest extends FolderCheckRequest {
  accept?: FolderAccept[];
}

export interface FolderDeleteOldRequest {
  role: FolderRole;
  /** The old path, typed. */
  confirm: string;
  accept?: 'shared'[];
}

/** What a refused change or deletion says (`409`): why, and what has to end first. */
export interface FolderRefusal {
  error: { code: string; message: string; reason?: string };
  problems?: FolderProblem[];
  warnings?: FolderProblem[];
  busy?: { kind: 'run' | 'download' | 'generation' | 'job'; id?: string; project?: string }[];
}

/** The answer of a restart: `202` the server is restarting, `200` it is not and the answer says what to do. */
export interface FolderRestartAnswer {
  status: number;
  restart: FolderRestart;
}
