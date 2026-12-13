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

/** A change of the cuts of a chopped song by hand (`POST …/chop/edit`): move the cut that starts a piece, split a piece, join it with the next one or delete the cut that starts it. */
export type ChopEdit =
  | { op: 'move' | 'split'; piece: number; at: number; noSnap?: boolean }
  | { op: 'join' | 'delete_cut'; piece: number };

/**
 * A change of the lines of a piece of a chopped song by hand (`POST …/chop/lines`): correct the text of a line, delete a line or add one. `piece` and `line` count from 1; `after` is the line the new one goes after (0 puts it first);
 * `start` and `end` (seconds of the song, inside the piece) come together or not at all.
 */
export type ChopLineEdit =
  | { op: 'edit'; piece: number; line: number; text: string }
  | { op: 'delete'; piece: number; line: number }
  | { op: 'add'; piece: number; after: number; text: string; start?: number; end?: number };

export interface ChopLine {
  text: string;
  start: number;
  end: number;
  heard?: 'yes' | 'missing' | 'doubtful' | 'squeezed';
  /** The person corrected or added this line by hand: the server says so and calls it `heard: yes`. */
  edited?: boolean;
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
  /** The name of the file with the sound of the piece (`002.wav`), as the chop wrote it; absent when the server names none. */
  audio?: string;
  /** How the cut that starts the piece was made (`hand` when the person made it), as the server says it. */
  cut?: string;
  /** The cut that starts the piece snapped to a word start or a beat. */
  snapped?: boolean;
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
  /** Some cut was made by hand (`manifest.cut.edited`, or a piece that says `cut: hand`: a chop that keeps the hand cuts does not set `edited`): a new chop replaces them unless it keeps them. */
  edited?: boolean;
  /** Some line was corrected, deleted or added by hand (`manifest.cut.lines_edited`): a new chop puts the lines back as heard unless it keeps them. */
  linesEdited?: boolean;
  /** The music-motion piece the chop read its words from (the answer of a chop names it; a chop read from the server's files later does not). */
  wordsPiece?: string;
  /** What the cuts followed: the words of the song's map, or only the beats and the loudness when no words were heard. */
  cutBy?: 'song_map' | 'beats';
  /** The options the chop was made with, as far as its manifest tells them: what a new chop needs to give the same automatic cuts (never `keepEdits`). */
  options?: ChopOptions;
  /** The options of `options` that the server does not keep and were worked out from the pieces (`everySeconds` of a chop cut every so many seconds). */
  inferred?: readonly string[];
}

/** Where the sound of a piece of the chop is: an address an `<audio>` can play, and whether it is a stand-in (a tone, in memory mode) and not the song. */
export interface PieceAudio {
  url: string;
  standIn?: boolean;
}

/** Whether the voice is separated from the song before its words are heard again: the server decides (`auto`), always, or never. */
export type HearSeparate = boolean | 'auto';

export interface HearOptions {
  /** The music-motion piece to hear; when it is not given the port looks for the one of the song. */
  piece?: string;
  separate?: HearSeparate;
}

/** What hearing the words of a song again answered: the piece that was heard, where its words come from now and why they were not heard, if the server says it. */
export interface HeardWords {
  piece: string;
  /** The song had no piece in Music in motion, so one was made to hear its words. */
  made?: boolean;
  source?: 'heard' | 'heard-voice';
  note?: string;
}

export interface CastMember {
  name: string;
  description: string;
  singer: boolean;
  /** The file of its picture; absent until one was drawn or uploaded. */
  reference: string | null;
  referenceSource: 'generated' | 'own' | null;
  /** The id of the model that drew the picture (also when the person asked for the automatic one); null for the person's own picture or one not drawn yet. */
  referenceModel: string | null;
  /** What the person asked the picture to show instead of the description, kept by the server; null when there is none. */
  referencePrompt: string | null;
}

/** An image model that can draw a member from a text, as the server lists it. */
export interface CastModel {
  id: string;
  name: string;
  available: boolean;
  /** Why it cannot be used now (not installed, licence, memory…), in the server's words. */
  reason?: string;
  /** Not used for anything labelled adult. */
  noAdult: boolean;
}

/** What the person changed before drawing: nothing is sent for what they did not touch. `prompt: ''` makes the server forget the kept text. */
export interface DrawOptions {
  prompt?: string;
  model?: string;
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

export type VideoclipState = 'draft' | 'queued' | 'running' | 'done' | 'failed';

/** A videoclip of the song (a music-motion piece made from it), as the list of the song's page shows it. */
export interface SongVideoclip {
  id: string;
  title: string;
  state: VideoclipState;
  /** 0 to 100. */
  progress: number;
  /** When it was made, in milliseconds since 1970 (0 when the server did not say). */
  createdAt: number;
  /** The address of the video, when done. */
  video?: string;
  sizeBytes?: number;
}

/** What the list of videoclips of a song asks: the page, the search over the title and the sort (`-created_at`, the default, or `title`). */
export interface VideoclipsQuery {
  limit: number;
  offset: number;
  q?: string;
  sort?: string;
  /** Only the pieces in these states, comma separated. */
  state?: string;
}

/** How many videoclips of the song are in each state under a search, whatever the state asked for. */
export interface VideoclipCounts {
  draft: number;
  queued: number;
  running: number;
  done: number;
  failed: number;
  total: number;
}

/** A page of the videoclips of a song, and how many there are in all. */
export interface VideoclipsPage {
  items: readonly SongVideoclip[];
  total: number;
}

export const finished = (state: RunState): boolean => state !== 'queued' && state !== 'running';

export type { SongRef };
