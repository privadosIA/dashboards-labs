import type { Observable } from 'rxjs';

import type { SongRef } from '../song/song-ref';
import type { AnimationEngine, Gpu, GpuPlan, GpuPlanChoice, LyricsFrom, LyricsResult, PieceLyrics, SongProject, CacheFreed, CacheFreedAll, CastModel, Chop, ChopEdit, ChopLineEdit, ChopOptions, ChopPiece, Clip, Direction, DrawOptions, Estimate, HearOptions, HeardWords, PieceAudio, ProjectChoices, ProjectPlan, ProjectScenes, RunProgress, SongPiece, SongVideoclip, Treatment, VideoclipCounts, VideoclipsPage, VideoclipsQuery, WriterOption } from './model';

/**
 * Why a call was refused: the server said no (`refused`, 422, its words in `message`), the thing is not there, it is busy, or the file is too big or the wrong type. `songLost` is a piece that
 * no longer has its song file (`409` with `reason: piece_song_missing`): it cannot hear words or render, and the person can delete it or make a new one from the song.
 */
export type FailureKind = 'refused' | 'notFound' | 'busy' | 'unavailable' | 'tooBig' | 'unreachable' | 'songLost';

/**
 * The server refused or could not do something of the videoclip. `message` is the server's own text, shown as it came: there is no machine-readable reason
 * to match on (a 422 carries only its words), so nothing reads it except the person; the one exception is `songLost`, which the server marks with a `reason`.
 */
export class VideoclipFailed extends Error {
  constructor(
    readonly kind: FailureKind,
    readonly status: number,
    message: string,
    /** The music-motion piece the refusal was about, when it was about one (a `songLost` names the piece that lost its song). */
    readonly piece?: string,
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
  /** Changes the cuts of a chopped song by hand and answers the chop as the server holds it now. A refusal (`422` for an operation that cannot be done, `409`, `404`) changes nothing. */
  editChop(song: SongRef, edit: ChopEdit): Observable<Chop>;
  /** Corrects, deletes or adds a line of a piece of the chop by hand (`POST …/chop/lines`); the chop the server answers replaces the one on screen. */
  editLines(song: SongRef, edit: ChopLineEdit): Observable<Chop>;
  /**
   * Hears the words of the song again (Whisper, with the voice separated first when asked or when the server can), on the music-motion piece the chop reads its words from, and answers where
   * they come from now. It only re-times the words: the lyrics stay. A song with no piece throws a `notFound` failure with `status` 0 (the server was not asked); the server's refusals are
   * `busy` (409), `unavailable` (503, 502), `notFound` (404) and `refused` (422). The chop is not made again: whoever asks does it.
   */
  hearWords(song: SongRef, options?: HearOptions): Observable<HeardWords>;
  /**
   * Where the sound of a piece of the chop is, to play it: the address of the file the chop wrote for it (with the ticket a server that asks for a token needs, since an `<audio>` cannot send a
   * header), or a stand-in in memory mode. `null` when the piece has no sound file. Reads nothing: the address is only built.
   */
  pieceAudio(song: SongRef, piece: ChopPiece): PieceAudio | null;
  /** The director writes the treatment of the video from the person's own `idea`. It is saved NOT approved. */
  writeTreatment(song: SongRef, idea: string, writer: Writer): Observable<Direction>;
  saveTreatment(song: SongRef, edit: TreatmentEdit): Observable<Direction>;
  /** Draws another picture of a member of the cast, or uses the person's own file (png, jpeg or webp, up to 10 MB). */
  drawReference(song: SongRef, member: string, options?: DrawOptions): Observable<Direction>;
  /** The models that can draw a member from a text (`text_to_image`), the ones that cannot be used now included, marked. An empty list when the server does not say. */
  castModels(): Observable<CastModel[]>;
  /** The animation engines the project can use, with what a clip of each takes on this machine. Empty when the server does not say. */
  animationEngines(): Observable<readonly AnimationEngine[]>;
  /** What the prompts can be written with, from the start: the models installed in the built-in Ollama (with their size and whether they fit) and the text model saved for each other provider. Empty when the server does not say. */
  writers(): Observable<readonly WriterOption[]>;
  uploadReference(song: SongRef, member: string, file: Blob): Observable<Direction>;
  /** The address of a member's picture, different after each change so it is never cached. */
  referenceUrl(song: SongRef, member: string, version: number): string;
  /** An address an `<img>` can show for a member's picture (the server wants the token, which an `<img>` cannot send, so the adapter may read it and hand an object address). */
  referencePicture(song: SongRef, member: string, version: number): Observable<string>;
  approveCast(song: SongRef): Observable<Direction>;
  /** The director writes every piece (or only the ones that have none). */
  writePrompts(song: SongRef, onlyMissing: boolean, writer: Writer): Observable<Direction>;
  /** The director writes exactly these pieces again (numbered from 1), even one with no faults or one the person wrote; the rest stay as they are. A number that is not a piece of the chop is refused before the model is asked. */
  writePromptsOf(song: SongRef, pieces: readonly number[], writer: Writer): Observable<Direction>;
  editPrompts(song: SongRef, piece: number, edit: PromptsEdit): Observable<Direction>;
  rewritePrompts(song: SongRef, piece: number, instruction: string, writer: Writer): Observable<Direction>;
  /** What the project would be (a dry run: nothing is made), or the project itself with an `id`. */
  project(song: SongRef, choices: ProjectChoices, dryRun: boolean): Observable<ProjectPlan>;
  /** The scenes of a project (its config), and the text they came from. */
  scenes(project: string): Observable<ProjectScenes>;
  /** Saves the project's definition; a refusal carries every line of the server's message. */
  saveScenes(project: string, yaml: string): Observable<void>;
  estimate(project: string, yaml: string): Observable<Estimate>;
  /** Launches a run of the project and answers its id. `plan` is how the cards share the work (nothing: the server decides). */
  startRun(project: string, gpu?: string, plan?: GpuPlanChoice): Observable<string>;
  /** Where a run would put its work among the cards, without starting it. `null` when the server cannot say (an older one, or an error). */
  gpuPlan(project: string, plan?: GpuPlanChoice): Observable<GpuPlan | null>;
  /** The graphics cards of the machine, so a run can be given one, several or all. Empty when the server does not say. */
  gpus(): Observable<readonly Gpu[]>;
  /** Asks the assistant (Ollama) to let go of the models it keeps loaded after its last use, and answers their names. They take RAM and video memory a run needs. */
  freeAssistantMemory(): Observable<readonly string[]>;
  /** The run as it goes: its state and the scenes it is in, until it ends. */
  watchRun(runId: string): Observable<RunProgress>;
  /** The address of a file of the project (the video, a picture of its sources), good for a `<video>` or an `<img>`. */
  fileUrl(project: string, path: string): string;
  /** The address a server path (the `video` of a piece, `/api/…`) is played at, with its ticket when the server asks for a token. */
  addressOf(path: string): string;
  /** The pieces of music-motion made from this song. */
  piecesOf(song: SongRef): Observable<readonly SongPiece[]>;
  /** One page of the videoclips of the song, newest first, with how many there are in all. */
  videoclips(song: SongRef, query: VideoclipsQuery): Observable<VideoclipsPage>;
  /** How many videoclips of the song are in each state, under the search `q` and whatever the state of a page: the numbers of the chips. */
  videoclipCounts(song: SongRef, q?: string): Observable<VideoclipCounts>;
  /** Makes one more piece from the song, with the server's defaults; the pieces that exist are not touched. Answers it. */
  makeVideoclip(song: SongRef): Observable<SongVideoclip>;
  /** Deletes a piece for good with its video; a piece being drawn is cancelled first (`busy` when the run did not stop in time). A piece that is already gone is not an error. */
  deleteVideoclip(id: string): Observable<void>;
  /** Leaves the song as if it had never been chopped (`DELETE …/chop`): the pieces, the hand edits, the treatment, the prompts and the cast with its pictures go. The song, its words, the pieces of Music in motion and the projects already made stay. A song with no chop is not an error. */
  deleteChop(song: SongRef): Observable<void>;
  /** The projects made from the chop of this song (`GET /api/projects?song_project=…`), newest first as the server lists them. Empty when the server does not say. */
  projectsOfSong(song: SongRef): Observable<readonly SongProject[]>;
  /** The video projects that are not made from any song, so one can be linked to this one (the projects made before the server kept the song). Empty when the server does not say. */
  candidateProjects(): Observable<readonly SongProject[]>;
  /** Says in the project that it was made from this song (`song_source` of its config), so the song lists it. */
  linkProject(project: string, song: SongRef): Observable<void>;
  /** Puts, changes or takes away the lyrics of a videoclip that exists (`POST /api/projects/{id}/lyrics`): `lyrics` is what the pieces not named show and `pieces` what the others do, by number. Nothing else of the project changes, so the next run only draws the words again. */
  setLyrics(project: string, lyrics: PieceLyrics, pieces?: Readonly<Record<number, PieceLyrics>>, from?: LyricsFrom): Observable<LyricsResult>;
  /** Deletes a project made from the chop, with everything it made (`DELETE /api/projects/{id}`). The song, its chop and its direction are not touched. A project that is already gone is not an error. */
  deleteProject(id: string): Observable<void>;
  /** Puts the clips of the project in the track of a piece (`replace` clears its other items first). */
  useClips(piece: string, project: string, replace: boolean): Observable<void>;
  /** What the project's cache takes, or null before it was measured. */
  cacheBytes(project: string): Observable<number | null>;
  freeCache(project: string, unused: boolean): Observable<CacheFreed>;
  freeAllCache(unused: boolean): Observable<CacheFreedAll>;
}
