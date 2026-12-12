import type { SongRef } from '../song/song-ref';

/** How the song is cut. */
export type ChopWay = 'auto' | 'line' | 'section' | 'fixed';
/** What to do with a silent end of the song: leave it out of the video, or keep it as a last piece. */
export type ChopTail = 'trim' | 'outro';

export interface ChopOptions {
  way?: ChopWay;
  minSeconds?: number;
  maxSeconds?: number;
  targetSeconds?: number;
  /** `WIDTHxHEIGHT`, both even. */
  size?: string;
  fps?: number;
  audio?: 'aac' | 'pcm';
  /** The length of a piece for `way: 'fixed'` (1 to 600). */
  everySeconds?: number;
  tail?: ChopTail;
  /** Keep the cuts made by hand in the earlier chop of the song. */
  keepEdits?: boolean;
}

export interface ChopLine {
  text: string;
  start: number;
  end: number;
  heard?: 'yes' | 'missing' | 'doubtful' | 'squeezed';
}

export interface ChopPiece {
  n: number;
  start: number;
  end: number;
  seconds: number;
  frames: number;
  section?: string;
  /** The silent end kept as a last piece: no lines and no words. */
  outro: boolean;
  /** The words were not sung as written: karaoke is off by default. */
  doubtful: boolean;
  lines: readonly ChopLine[];
}

/** What the cut found about silence at the ends of the song. */
export interface ChopSilence {
  headSeconds?: number;
  tailSeconds?: number;
  /** The silent end was left out: the length of the video is the sound's, not the file's. */
  trimmed: boolean;
}

export interface Chop {
  /** Where the files are, in the song's project. */
  folder: string;
  /** The length of the video, in seconds (the sound's, when a silent end was left out). */
  seconds: number;
  fps: number;
  size: string;
  /** What the server says about the cut, in its words. */
  notes: readonly string[];
  silence: ChopSilence | null;
  pieces: readonly ChopPiece[];
}

export interface CastMember {
  name: string;
  description: string;
  singer: boolean;
  /** The file of its picture; absent until one was drawn or uploaded. */
  reference: string | null;
  referenceSource: 'generated' | 'own' | null;
}

export interface Treatment {
  logline: string;
  look: { palette: string; lens?: string; era?: string; grain?: string };
  arc: string;
  cast: readonly CastMember[];
  /** The pictures of the cast were approved (any change of the cast takes it back). */
  castApproved: boolean;
  by: string;
  approved: boolean;
  note?: string;
  provider?: string;
  model?: string;
}

export interface PiecePrompts {
  /** The number of the piece in the chop, from 1. */
  n: number;
  imagePrompt: string;
  videoPrompt: string;
  camera: string;
  shotSize?: string;
  energy?: string;
  cast: readonly string[];
  singerOnCamera: boolean;
  continuityNote: string;
  by: string;
  note?: string;
}

export interface Direction {
  treatment: Treatment | null;
  prompts: readonly PiecePrompts[];
  /** How many pieces were written by the fallback, the number the checks flagged, and the server's advice. */
  fallback?: number;
  review?: number;
  suggestion?: string;
}

/** What the server holds of a song's videoclip: its chop and what the director wrote. `chop` is null when it was not chopped. */
export interface Clip {
  chop: Chop | null;
  direction: Direction;
}

export type PieceKind = 'generated' | 'picture' | 'clip' | 'motion' | 'black';
export type PieceLyrics = 'none' | 'subtitle' | 'karaoke';
export type Continuity = 'look' | 'cast' | 'continuous' | 'keyframes';

export interface PieceChoice {
  kind?: PieceKind;
  lyrics?: PieceLyrics;
  clip?: string;
  clipStart?: number;
  /** Keep the sound of the clip under the song (only for `kind: 'clip'`). */
  clipAudio?: boolean;
}

/** The model that redraws the cast's references: the server's default (empty), Ideogram 4.6, or the best of Kontext and Qwen. */
export type RetouchEngine = '' | 'ideogram' | 'kontext';

export interface ProjectChoices {
  /** The new project; not needed for a dry run. */
  id?: string;
  yaml: string;
  lyrics?: PieceLyrics;
  crossfade?: number;
  maxClipSeconds?: number;
  continuity?: Continuity;
  /** With continuity `continuous`: the clips a chain may have before the next piece starts again from its own picture (empty or 0: the server's 4). */
  chainClips?: number;
  /** With a continuity other than `look`: the editing model that redraws the cast (empty or absent: the server's choice). */
  retouchEngine?: RetouchEngine;
  /** Who writes the prompts of the pieces that have none (empty: the one the assistant task is routed to). */
  provider?: string;
  model?: string;
  pieces?: Readonly<Record<number, PieceChoice>>;
}

export interface PlannedPiece {
  n: number;
  kind: PieceKind;
  lyrics: PieceLyrics;
  /** The ids of the scenes of the piece. */
  scenes: readonly string[];
  seconds: number;
  frames?: number;
  singer: boolean;
  outro: boolean;
  /** Whose reference picture the first scene redraws. */
  cast?: string;
  /** With `continuous`: the scene whose last frame the first scene of the piece goes on from. With `keyframes`: the scene that ends on this piece's first picture. */
  continues?: string;
  /** With continuity `keyframes`: the scene the last clip of the piece ends on (the first scene of the next piece of the section). */
  endsOn?: string;
  /** With continuity `continuous`: how many clips the piece's chain has after it. */
  chainClips?: number;
}

export interface Shot {
  scene: string;
  piece: number;
  start: number;
  end: number;
  singer: boolean;
}

/** A project made from a chop, or what a dry run says it would be. */
export interface ProjectPlan {
  id?: string;
  yaml: string;
  pieces: readonly PlannedPiece[];
  warnings: readonly string[];
  shots: readonly Shot[];
}

export interface CacheFreed {
  freedBytes: number;
  /** What the cache still takes. */
  cacheBytes: number;
}

export interface CacheFreedAll {
  freedBytes: number;
  projects: readonly { id: string; freedBytes: number }[];
  /** The projects left alone because they have a run, with the server's words. */
  skipped: readonly { id: string; reason: string }[];
}

/** A scene of a project as the scene view reads it from `parsed.scenes[]` (prose in the contract: only the fields the view uses). */
export interface Scene {
  id: string;
  prompt: string;
  /** The scene it goes on from: it has no picture of its own. */
  dependsOn?: string;
  /** The picture of the cast it redraws (a file of the project's sources). */
  retouch?: string;
  /** With Ideogram 4.6: up to three more pictures of the sources the edit looks at, after `retouch`. */
  retouchRefs?: readonly string[];
  /** With continuity `keyframes`: the LATER scene whose own first picture this clip ends on. */
  endFrom?: string;
}

export interface ProjectScenes {
  yaml: string;
  scenes: readonly Scene[];
  /** The project retouches with Ideogram 4.6 (`defaults.retouch.model_set.ideogram`): its scenes may add `retouchRefs`. */
  ideogram?: boolean;
}

export interface Estimate {
  seconds: number;
  source: 'history' | 'table' | 'mixed';
  /** Phases the cache will reuse, which add nothing. */
  cachedPhases: number;
}

export type RunState = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled' | 'interrupted';

/** Where a scene is: the phase it was last seen in, and whether that phase ended. */
export interface SceneProgress {
  id: string;
  phase: string;
  done: boolean;
}

export interface RunProgress {
  id: string;
  state: RunState;
  error?: string;
  /** The video, a path inside the project, once the run succeeded. */
  artifact?: string;
  scenes: readonly SceneProgress[];
}

/** A piece of music-motion made from this song, to put the clips in. */
export interface SongPiece {
  id: string;
  title: string;
}

export const finished = (state: RunState): boolean => state !== 'queued' && state !== 'running';

export type { SongRef };
