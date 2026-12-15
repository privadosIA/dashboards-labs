import type { ChopOptions, ChopWay, Estimate, ProjectScenes, RunProgress, RunState, Scene, SceneProgress, CacheFreed, CacheFreedAll, CastMember, Chop, ChopPiece, ChopSilence, Direction, ImageModel, PiecePrompts, PlannedPiece, ProjectChoices, ProjectPlan, Shot, Treatment, WriterOption } from './model';

/** The server's words for what the videoclip answers. The contract describes these answers in prose, so they are typed here, field by field, as the screens use them. */
export interface RawLine {
  text: string;
  start: number;
  end: number;
  heard?: 'yes' | 'missing' | 'doubtful' | 'squeezed';
  edited?: boolean;
}
export interface RawPiece {
  n: number;
  start: number;
  end: number;
  seconds: number;
  frames: number;
  section?: string;
  outro?: boolean;
  doubtful?: boolean;
  audio?: string;
  cut?: string;
  snapped?: boolean;
  lines?: RawLine[];
}
export interface RawManifest {
  seconds: number;
  fps: number;
  size: string;
  container?: 'mp4' | 'mov';
  audio_codec?: string;
  cut?: { by?: 'song_map' | 'beats'; way?: ChopWay; min_seconds?: number; max_seconds?: number; edited?: boolean; lines_edited?: boolean; notes?: string[]; silence?: { head_seconds?: number; tail_seconds?: number; trimmed?: boolean } };
  pieces: RawPiece[];
}
export interface RawCast {
  name: string;
  description?: string;
  singer?: boolean;
  reference?: string;
  reference_source?: 'generated' | 'own';
  reference_model?: string;
  reference_prompt?: string;
}
export interface RawTreatment {
  logline: string;
  look?: { palette?: string; lens?: string; era?: string; grain?: string };
  arc: string;
  cast?: RawCast[];
  cast_approved?: boolean;
  by?: string;
  approved?: boolean;
  note?: string;
  provider?: string;
  model?: string;
}
export interface RawPrompt {
  image_prompt: string;
  video_prompt: string;
  camera?: string;
  shot_size?: string;
  energy?: string;
  cast?: string[];
  singer_on_camera?: boolean;
  continuity_note?: string;
  by?: string;
  note?: string;
  review?: unknown;
}
export interface RawDirection {
  folder?: string;
  direction?: { treatment?: RawTreatment; pieces?: RawPrompt[] };
  fallback?: number;
  review?: number;
  suggestion?: string;
  review_pieces?: number[];
  options?: RawWriterOption[];
  default?: RawWriterOption;
}
export interface RawWriterOption {
  provider: string;
  name: string;
  model: string;
  remote?: boolean;
  consented?: boolean;
  size_bytes?: number;
  fits?: boolean;
  default?: boolean;
}
export interface RawImageModel {
  id: string;
  name: string;
  description?: string;
  current?: boolean;
  default?: boolean;
  fits?: boolean;
  reason?: string;
  vram_mb?: number;
  min_ram_gb?: number;
  size_bytes?: number;
  steps?: number;
  seconds_per_picture?: number;
  measured?: boolean;
  quality?: string | number;
  commercial?: string | boolean;
  license?: string;
  commercial_note?: string;
  no_adult?: boolean;
  adult?: boolean;
}
export interface RawPlanned {
  n: number;
  kind: PlannedPiece['kind'];
  lyrics: PlannedPiece['lyrics'];
  scenes: string[];
  seconds: number;
  frames?: number;
  singer?: boolean;
  outro?: boolean;
  cast?: string;
  continues?: string;
  ends_on?: string;
  chain_clips?: number;
}
export interface RawProject {
  id?: string;
  yaml: string;
  pieces?: RawPlanned[];
  warnings?: string[];
  shots?: { scene: string; piece: number; start: number; end: number; singer?: boolean }[];
  image_models?: RawImageModel[];
}

/** The most common length of the pieces of a chop cut every so many seconds (the server keeps no `every_seconds`), to half a second: the last piece and the outro are the ones that are shorter. Needs three pieces. */
const everySecondsOf = (pieces: readonly ChopPiece[]): number | undefined => {
  if (pieces.length < 3) return undefined;
  const counts = new Map<number, number>();
  for (const p of pieces.slice(0, -1).filter((q) => !q.outro)) {
    const half = Math.round(p.seconds * 2) / 2;
    counts.set(half, (counts.get(half) ?? 0) + 1);
  }
  const best = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  return best && best[0] >= 1 ? best[0] : undefined;
};

/** The options a chop was made with, from what its manifest keeps: the way, the limits of an automatic chop, the size, the frames per second, the sound format and what was done with a silent end. */
const optionsOf = (raw: RawManifest, pieces: readonly ChopPiece[]): { options: ChopOptions; inferred: readonly string[] } => {
  const cut = raw.cut;
  const way = cut?.way;
  const options: ChopOptions = { ...(way ? { way } : {}), size: raw.size, fps: raw.fps };
  if (way === 'auto') {
    if ((cut?.min_seconds ?? 0) > 0) options.minSeconds = cut?.min_seconds;
    if ((cut?.max_seconds ?? 0) > 0) options.maxSeconds = cut?.max_seconds;
  }
  const inferred: string[] = [];
  if (way === 'fixed') {
    const every = everySecondsOf(pieces);
    if (every !== undefined) {
      options.everySeconds = every;
      inferred.push('everySeconds');
    }
  }
  if (raw.audio_codec) options.audio = raw.audio_codec === 'pcm_s16le' ? 'pcm' : 'aac';
  if (cut?.silence) options.tail = cut.silence.trimmed === true ? 'trim' : 'outro';
  return { options, inferred };
};

/**
 * A piece is badged only while one of its lines is still not as written and has not been corrected by hand. The server clears `doubtful` when a line is corrected or deleted, but it has left it set on a piece whose
 * lines are all `yes` (seen on the 180), so the badge is read from the lines the person sees, never from the flag alone.
 */
const stillDoubtful = (p: RawPiece): boolean => p.doubtful === true && (p.lines ?? []).some((l) => l.heard !== undefined && l.heard !== 'yes' && l.edited !== true);

export const toChop = (raw: RawManifest, folder: string, wordsPiece?: string): Chop => {
  const silence = raw.cut?.silence;
  const pieces: ChopPiece[] = raw.pieces.map((p) => ({
    n: p.n,
    start: p.start,
    end: p.end,
    seconds: p.seconds,
    frames: p.frames,
    ...(p.section ? { section: p.section } : {}),
    outro: p.outro === true,
    doubtful: stillDoubtful(p),
    ...(p.audio ? { audio: p.audio } : {}),
    ...(p.cut ? { cut: p.cut } : {}),
    ...(p.snapped !== undefined ? { snapped: p.snapped } : {}),
    lines: p.lines ?? [],
  }));
  const found: ChopSilence | null = silence
    ? { trimmed: silence.trimmed === true, ...(silence.head_seconds !== undefined ? { headSeconds: silence.head_seconds } : {}), ...(silence.tail_seconds !== undefined ? { tailSeconds: silence.tail_seconds } : {}) }
    : null;
  const made = optionsOf(raw, pieces);
  return { folder, seconds: raw.seconds, fps: raw.fps, size: raw.size, options: made.options, ...(made.inferred.length ? { inferred: made.inferred } : {}), notes: raw.cut?.notes ?? [], silence: found, pieces, ...(raw.cut?.edited || pieces.some((p) => p.cut === 'hand') ? { edited: true } : {}), ...(raw.cut?.lines_edited || pieces.some((p) => p.lines.some((l) => l.edited)) ? { linesEdited: true } : {}), ...(wordsPiece ? { wordsPiece } : {}), ...(raw.cut?.by ? { cutBy: raw.cut.by } : {}) };
};

const toMember = (m: RawCast): CastMember => ({ name: m.name, description: m.description ?? '', singer: m.singer === true, reference: m.reference ?? null, referenceSource: m.reference_source ?? null, referenceModel: m.reference_model || null, referencePrompt: m.reference_prompt || null });

export const toTreatment = (raw: RawTreatment): Treatment => ({
  logline: raw.logline,
  look: { palette: raw.look?.palette ?? '', ...(raw.look?.lens ? { lens: raw.look.lens } : {}), ...(raw.look?.era ? { era: raw.look.era } : {}), ...(raw.look?.grain ? { grain: raw.look.grain } : {}) },
  arc: raw.arc,
  cast: (raw.cast ?? []).map(toMember),
  castApproved: raw.cast_approved === true,
  by: raw.by ?? '',
  approved: raw.approved === true,
  ...(raw.note ? { note: raw.note } : {}),
  ...(raw.provider ? { provider: raw.provider } : {}),
  ...(raw.model ? { model: raw.model } : {}),
});

const toPrompts = (raw: RawPrompt, n: number): PiecePrompts => ({
  n,
  imagePrompt: raw.image_prompt,
  videoPrompt: raw.video_prompt,
  camera: raw.camera ?? '',
  ...(raw.shot_size ? { shotSize: raw.shot_size } : {}),
  ...(raw.energy ? { energy: raw.energy } : {}),
  cast: raw.cast ?? [],
  singerOnCamera: raw.singer_on_camera === true,
  continuityNote: raw.continuity_note ?? '',
  by: raw.by ?? '',
  ...(raw.note ? { note: raw.note } : {}),
  ...(Array.isArray(raw.review) && raw.review.some((r) => typeof r === 'string' && r) ? { review: raw.review.filter((r): r is string => typeof r === 'string' && r !== '') } : {}),
});

/** What the director wrote: the treatment (if any) and the prompts of the pieces, numbered from 1 in the order the server keeps them. */
const toWriterOption = (o: RawWriterOption): WriterOption => ({
  provider: o.provider,
  name: o.name,
  model: o.model,
  remote: o.remote === true,
  consented: o.consented === true,
  ...(o.size_bytes !== undefined ? { sizeBytes: o.size_bytes } : {}),
  ...(o.fits !== undefined ? { fits: o.fits } : {}),
  isDefault: o.default === true,
});

const toImageModel = (m: RawImageModel): ImageModel => ({
  id: m.id,
  name: m.name || m.id,
  ...(m.description ? { description: m.description } : {}),
  current: m.current === true,
  isDefault: m.default === true,
  fits: m.fits !== false,
  ...(m.reason ? { reason: m.reason } : {}),
  ...(m.vram_mb !== undefined ? { vramMb: m.vram_mb } : {}),
  ...(m.min_ram_gb !== undefined ? { minRamGb: m.min_ram_gb } : {}),
  ...(m.size_bytes !== undefined ? { sizeBytes: m.size_bytes } : {}),
  ...(m.steps !== undefined ? { steps: m.steps } : {}),
  ...(m.seconds_per_picture !== undefined ? { secondsPerPicture: m.seconds_per_picture } : {}),
  ...(m.measured !== undefined ? { measured: m.measured } : {}),
  ...(m.quality !== undefined && m.quality !== '' ? { quality: String(m.quality) } : {}),
  ...(m.commercial !== undefined ? { commercial: m.commercial === true ? 'yes' : m.commercial === false ? 'no' : m.commercial } : {}),
  ...(m.license ? { license: m.license } : {}),
  ...(m.commercial_note ? { commercialNote: m.commercial_note } : {}),
  ...(m.no_adult !== undefined ? { noAdult: m.no_adult } : {}),
  ...(m.adult !== undefined ? { adult: m.adult } : {}),
});

export const toDirection = (raw: RawDirection | null | undefined): Direction => ({
  treatment: raw?.direction?.treatment ? toTreatment(raw.direction.treatment) : null,
  prompts: (raw?.direction?.pieces ?? []).map((p, i) => toPrompts(p, i + 1)),
  ...(raw?.fallback ? { fallback: raw.fallback } : {}),
  ...(raw?.review ? { review: raw.review } : {}),
  ...(raw?.suggestion ? { suggestion: raw.suggestion } : {}),
  ...(raw?.review_pieces?.length ? { reviewPieces: raw.review_pieces } : {}),
  ...(raw?.options?.length ? { writers: raw.options.map(toWriterOption) } : {}),
  ...(raw?.default ? { defaultWriter: toWriterOption(raw.default) } : {}),
});

export const toPlan = (raw: RawProject): ProjectPlan => ({
  ...(raw.id ? { id: raw.id } : {}),
  yaml: raw.yaml,
  pieces: (raw.pieces ?? []).map((p) => ({
    n: p.n,
    kind: p.kind,
    lyrics: p.lyrics,
    scenes: p.scenes,
    seconds: p.seconds,
    ...(p.frames !== undefined ? { frames: p.frames } : {}),
    singer: p.singer === true,
    outro: p.outro === true,
    ...(p.cast ? { cast: p.cast } : {}),
    ...(p.continues ? { continues: p.continues } : {}),
    ...(p.ends_on ? { endsOn: p.ends_on } : {}),
    ...(p.chain_clips !== undefined ? { chainClips: p.chain_clips } : {}),
  })),
  warnings: raw.warnings ?? [],
  shots: (raw.shots ?? []).map((s): Shot => ({ scene: s.scene, piece: s.piece, start: s.start, end: s.end, singer: s.singer === true })),
  ...(raw.image_models?.length ? { imageModels: raw.image_models.map(toImageModel) } : {}),
});

/** The body of `chop/project`, in the server's words. */
export function projectBody(choices: ProjectChoices, dryRun: boolean): Record<string, unknown> {
  const pieces: Record<string, Record<string, unknown>> = {};
  for (const [n, c] of Object.entries(choices.pieces ?? {})) {
    pieces[n] = {
      ...(c.kind ? { kind: c.kind } : {}),
      ...(c.lyrics ? { lyrics: c.lyrics } : {}),
      ...(c.clip ? { clip: c.clip } : {}),
      ...(c.clipStart !== undefined ? { clip_start: c.clipStart } : {}),
      ...(c.clipAudio !== undefined ? { clip_audio: c.clipAudio } : {}),
    };
  }
  return {
    ...(choices.id ? { id: choices.id } : {}),
    yaml: choices.yaml,
    ...(choices.lyrics ? { lyrics: choices.lyrics } : {}),
    ...(choices.crossfade !== undefined ? { crossfade: choices.crossfade } : {}),
    ...(choices.maxClipSeconds !== undefined ? { max_clip_seconds: choices.maxClipSeconds } : {}),
    ...(choices.continuity ? { continuity: choices.continuity } : {}),
    ...(choices.chainClips ? { chain_clips: choices.chainClips } : {}),
    ...(choices.retouchEngine ? { retouch_engine: choices.retouchEngine } : {}),
    ...(choices.imageModel ? { image_model: choices.imageModel } : {}),
    ...(choices.provider ? { provider: choices.provider } : {}),
    ...(choices.model ? { model: choices.model } : {}),
    ...(Object.keys(pieces).length ? { pieces } : {}),
    ...(dryRun ? { dry_run: true } : {}),
  };
}

export const toFreed = (raw: { freed_bytes: number; cache_bytes: number }): CacheFreed => ({ freedBytes: raw.freed_bytes, cacheBytes: raw.cache_bytes });

export const toFreedAll = (raw: { freed_bytes: number; projects: { id: string; freed_bytes: number }[]; skipped: { id: string; reason: string }[] }): CacheFreedAll => ({
  freedBytes: raw.freed_bytes,
  projects: raw.projects.map((p) => ({ id: p.id, freedBytes: p.freed_bytes })),
  skipped: raw.skipped,
});

type RawScene = Record<string, unknown>;

/** The scenes of `GET /api/projects/{id}/config` (`parsed.scenes[]` is prose in the contract): the fields the view uses, read with a guard. */
export function toScenes(raw: { yaml?: unknown; parsed?: { scenes?: unknown; defaults?: unknown; subtitles?: unknown } } | null): ProjectScenes {
  const list = Array.isArray(raw?.parsed?.scenes) ? (raw?.parsed?.scenes as unknown[]) : [];
  const scenes: Scene[] = list
    .filter((x): x is RawScene => !!x && typeof x === 'object' && typeof (x as RawScene)['id'] === 'string')
    .map((x) => ({
      id: x['id'] as string,
      prompt: typeof x['prompt'] === 'string' ? x['prompt'] : '',
      ...(typeof x['depends_on'] === 'string' && x['depends_on'] ? { dependsOn: x['depends_on'] } : {}),
      ...(typeof x['retouch'] === 'string' && x['retouch'] ? { retouch: x['retouch'] } : {}),
      ...(Array.isArray(x['retouch_refs']) && x['retouch_refs'].some((r) => typeof r === 'string') ? { retouchRefs: (x['retouch_refs'] as unknown[]).filter((r): r is string => typeof r === 'string' && r !== '') } : {}),
      ...(typeof x['end_from'] === 'string' && x['end_from'] ? { endFrom: x['end_from'] } : {}),
    }));
  const defaults = raw?.parsed?.defaults as
    | { model_set?: { diffusion_model?: unknown }; animate?: { engine?: unknown }; retouch?: { model_set?: { ideogram?: unknown; diffusion_model?: unknown } } }
    | undefined;
  const named = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);
  const imageModel = named(defaults?.model_set?.diffusion_model);
  const animationEngine = named(defaults?.animate?.engine);
  const retouchModel = named(defaults?.retouch?.model_set?.diffusion_model);
  const animated = list.filter((x) => !!x && typeof x === 'object' && (x as RawScene)['animate'] === true).length;
  const subtitles = raw?.parsed?.subtitles as { file?: unknown } | undefined;
  return {
    yaml: typeof raw?.yaml === 'string' ? raw.yaml : '',
    scenes,
    ...(imageModel ? { imageModel } : {}),
    ...(animationEngine ? { animationEngine } : {}),
    ...(retouchModel ? { retouchModel } : {}),
    ...(animated > 0 ? { animated } : {}),
    ...(named(subtitles?.file) ? { lyricsIn: true } : {}),
    ...(defaults?.retouch?.model_set?.ideogram === true ? { ideogram: true } : {}),
  };
}

export const toEstimate = (raw: { seconds: number; source: Estimate['source']; cached_phases?: number }): Estimate => ({ seconds: raw.seconds, source: raw.source, cachedPhases: raw.cached_phases ?? 0 });

/** What the run's events say of the scenes: the last phase each was seen in, and whether it ended. `_global` is the join of the scenes, not a scene. */
export function sceneProgress(events: readonly { type?: string; scene_id?: string; phase?: string }[]): SceneProgress[] {
  const seen = new Map<string, SceneProgress>();
  for (const e of events) {
    if (!e.scene_id || e.scene_id === '_global' || !e.phase) continue;
    if (e.type === 'phase_start') seen.set(e.scene_id, { id: e.scene_id, phase: e.phase, done: false });
    else if (e.type === 'phase_end') seen.set(e.scene_id, { id: e.scene_id, phase: e.phase, done: true });
  }
  return [...seen.values()];
}

export const toRun = (raw: { run: { id: string; state: RunState; error?: string; artifact?: string } }, scenes: readonly SceneProgress[]): RunProgress => ({
  id: raw.run.id,
  state: raw.run.state,
  ...(raw.run.error ? { error: raw.run.error } : {}),
  ...(raw.run.artifact ? { artifact: raw.run.artifact } : {}),
  scenes,
});
