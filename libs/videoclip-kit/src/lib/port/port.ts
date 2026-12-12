import type { Observable } from 'rxjs';

import type { SongRef } from '../song/song-ref';
import type { CacheFreed, CacheFreedAll, Chop, ChopOptions, Clip, Direction, Estimate, ProjectChoices, ProjectPlan, ProjectScenes, RunProgress, SongPiece, Treatment } from './model';

/** Why a call was refused: the server said no (`refused`, 422, its words in `message`), the thing is not there, it is busy, or the file is too big or the wrong type. */
export type FailureKind = 'refused' | 'notFound' | 'busy' | 'unavailable' | 'tooBig' | 'unreachable';

/**
 * The server refused or could not do something of the videoclip. `message` is the server's own text, shown as it came: there is no machine-readable reason
 * to match on (a 422 carries only its words), so nothing reads it except the person.
 */
export class VideoclipFailed extends Error {
  constructor(
    readonly kind: FailureKind,
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'VideoclipFailed';
  }
}

/** The treatment as the person edits it: what `PUT …/treatment` takes. Pictures of the cast are never sent: the server keeps them. */
export interface TreatmentEdit {
  logline: string;
  look: Treatment['look'];
  arc: string;
  cast: readonly { name: string; description: string; singer: boolean }[];
  approved: boolean;
}

export interface PromptsEdit {
  imagePrompt?: string;
  videoPrompt?: string;
  camera?: string;
  singerOnCamera?: boolean;
  continuityNote?: string;
}

/** The assistant that writes: empty means the one the assistant task is routed to. */
export interface Writer {
  provider?: string;
  model?: string;
}

/**
 * Everything the screens need from whoever makes the videoclip of a song, and nothing about how it is done. A call that the server refuses throws
 * `VideoclipFailed`. The calls that write with the assistant can take up to a minute; the cast pictures too.
 */
export interface VideoclipPort {
  /** What the server holds of the song's videoclip (the chop, the treatment and the prompts); `chop` is null when the song has not been chopped. */
  load(song: SongRef): Observable<Clip>;
  chop(song: SongRef, options: ChopOptions): Observable<Chop>;
  /** The director writes the treatment of the video from the person's own `idea`. It is saved NOT approved. */
  writeTreatment(song: SongRef, idea: string, writer: Writer): Observable<Direction>;
  saveTreatment(song: SongRef, edit: TreatmentEdit): Observable<Direction>;
  /** Draws another picture of a member of the cast, or uses the person's own file (png, jpeg or webp, up to 10 MB). */
  drawReference(song: SongRef, member: string): Observable<Direction>;
  uploadReference(song: SongRef, member: string, file: Blob): Observable<Direction>;
  /** The address of a member's picture, different after each change so it is never cached. */
  referenceUrl(song: SongRef, member: string, version: number): string;
  approveCast(song: SongRef): Observable<Direction>;
  /** The director writes every piece (or only the ones that have none). */
  writePrompts(song: SongRef, onlyMissing: boolean, writer: Writer): Observable<Direction>;
  editPrompts(song: SongRef, piece: number, edit: PromptsEdit): Observable<Direction>;
  rewritePrompts(song: SongRef, piece: number, instruction: string, writer: Writer): Observable<Direction>;
  /** What the project would be (a dry run: nothing is made), or the project itself with an `id`. */
  project(song: SongRef, choices: ProjectChoices, dryRun: boolean): Observable<ProjectPlan>;
  /** The scenes of a project (its config), and the text they came from. */
  scenes(project: string): Observable<ProjectScenes>;
  /** Saves the project's definition; a refusal carries every line of the server's message. */
  saveScenes(project: string, yaml: string): Observable<void>;
  estimate(project: string, yaml: string): Observable<Estimate>;
  /** Launches a run of the project and answers its id. */
  startRun(project: string): Observable<string>;
  /** The run as it goes: its state and the scenes it is in, until it ends. */
  watchRun(runId: string): Observable<RunProgress>;
  /** The address of a file of the project (the video, a picture of its sources), good for a `<video>` or an `<img>`. */
  fileUrl(project: string, path: string): string;
  /** The pieces of music-motion made from this song. */
  piecesOf(song: SongRef): Observable<readonly SongPiece[]>;
  /** Puts the clips of the project in the track of a piece (`replace` clears its other items first). */
  useClips(piece: string, project: string, replace: boolean): Observable<void>;
  /** What the project's cache takes, or null before it was measured. */
  cacheBytes(project: string): Observable<number | null>;
  freeCache(project: string, unused: boolean): Observable<CacheFreed>;
  freeAllCache(unused: boolean): Observable<CacheFreedAll>;
}
