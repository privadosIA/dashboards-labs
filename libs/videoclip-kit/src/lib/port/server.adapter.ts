import { ApiError, type ApiClient } from '@lab/api-client';
import { Observable, catchError, concatMap, defer, first, forkJoin, from, map, of, switchMap, throwError, timer } from 'rxjs';

import { setYamlPath } from '../core/base-yaml';
import type { SongRef } from '../song/song-ref';
import { finished, type CacheFreed, type CacheFreedAll, type CastModel, type Chop, type ChopEdit, type ChopLineEdit, type ChopOptions, type ChopPiece, type PieceAudio, type HearOptions, type HeardWords, type Clip, type Direction, type DrawOptions, type Estimate, type ProjectChoices, type ProjectPlan, type ProjectScenes, type SongVideoclip, type WriterOption, type AnimationEngine, type Gpu, type GpuPlan, type GpuPlanChoice, type GpuPlanMode, type SongProject, type LyricsResult, type LyricsFrom, type PieceLyrics, type VideoclipCounts, type VideoclipState, type VideoclipsPage, type VideoclipsQuery, type RunProgress, type SceneProgress, type SongPiece } from './model';
import { VideoclipFailed, type PromptsEdit, type TreatmentEdit, type VideoclipPort, type Writer } from './port';
import { projectBody, sceneProgress, toChop, toDirection, toEstimate, toFreed, toFreedAll, toPlan, toRun, toScenes, type RawDirection, type RawManifest, type RawProject } from './server.mapping';

/** What the adapter uses of the API client. The contract describes most answers of the videoclip in prose, so they are read as JSON and typed in `server.mapping`. */
export type VideoclipApi = Pick<ApiClient, 'get' | 'getPage' | 'post' | 'put' | 'delete' | 'getBlobAt' | 'urlOf'>;

const MAX_PICTURE = 10 * 1024 * 1024;
const PICTURE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const BASE = '/api/projects/{id}/songs/{track}/{variant}/chop';
/** How the engines are called on a screen. */
const ENGINE_NAMES: Record<string, string> = { 'ltx-2.3': 'LTX 2.3', 'minimax-h3': 'MiniMax H3', wan: 'Wan', animatediff: 'AnimateDiff' };
/** The engines whose model files the server fills in when the base names none (the contract of `chop/project`): with Wan and AnimateDiff the files are written in the base project. */
const COMPLETED_ENGINES = ['ltx-2.3', 'minimax-h3'];
const PIECES = '/api/music-motion/pieces';
/** How many pieces of a song are read to find the one whose words were heard. */
const PIECES_READ = 5;
const WORDS_HEARD = ['heard', 'heard-voice', 'edited'];

/** How many pieces of one song the pickers read (the server's most for a page is 500). */
const PIECES_READ_MAX = 200;

/** What the list of the pieces carries of one piece. */
interface RawVideoclip {
  id: string;
  title?: string;
  state?: string;
  progress?: number;
  created_at?: string;
  video?: string;
  size_bytes?: number;
}

const STATES: readonly VideoclipState[] = ['draft', 'queued', 'running', 'done', 'failed'];

function toVideoclip(p: RawVideoclip): SongVideoclip {
  const at = p.created_at ? Date.parse(p.created_at) : NaN;
  return {
    id: p.id,
    title: p.title ?? p.id,
    state: (STATES as readonly string[]).includes(p.state ?? '') ? (p.state as VideoclipState) : 'draft',
    progress: p.progress ?? 0,
    createdAt: Number.isFinite(at) ? at : 0,
    ...(p.video ? { video: p.video } : {}),
    ...(p.size_bytes !== undefined ? { sizeBytes: p.size_bytes } : {}),
  };
}

/** What the adapter reads of a music-motion piece (the list has no song map, the piece has). */
interface RawMotionPiece {
  id: string;
  created_at?: string;
  source?: { project: string; track_id: string; variant: number };
  song_map?: { words_source?: string };
  words_note?: string;
}

/** What the adapter reads of an entry of `image_models` in `GET /api/generation/options`. */
interface RawImageModel {
  id: string;
  name?: string;
  available?: boolean;
  reason?: string;
  text_to_image?: boolean;
  no_adult?: boolean;
}

/** A call the typed client cannot spell (the answer is prose in the contract, the body is a file): the same client, called loosely. */
type Loose = (path: string, options?: { path?: Record<string, unknown>; body?: unknown; query?: Record<string, unknown> }) => Observable<unknown>;

/** The server's refusal as the screens read it: its own words, with what kind of refusal it was. */
export function failure(e: unknown): VideoclipFailed {
  if (e instanceof VideoclipFailed) return e;
  if (!(e instanceof ApiError)) return new VideoclipFailed('unreachable', 0, e instanceof Error ? e.message : String(e));
  const kind = e.status === 409 && e.reason === 'piece_song_missing' ? 'songLost' : e.status === 404 ? 'notFound' : e.status === 409 ? 'busy' : e.status === 413 ? 'tooBig' : e.status === 0 ? 'unreachable' : e.status === 503 || e.status === 502 ? 'unavailable' : 'refused';
  return new VideoclipFailed(kind, e.status, e.message);
}

/** The part of an event source the adapter reads (the browser's `EventSource` is one). */
export interface EventsLike {
  onmessage: ((e: { data: string }) => void) | null;
  close(): void;
}

/** What the adapter is given beyond the API client: how to open a run's event stream (with a ticket, if the server asks for a token) and how often to ask for its state. */
export interface ServerVideoclipOptions {
  openEvents?: (url: string) => EventsLike;
  pollMs?: number;
  /** Gives an address of a sound or a picture its ticket when the server is reached with a token (an `<audio>` cannot send the header); without it the address is used as it is. */
  withTicket?: (url: string) => string;
  /** The name this dashboard gives itself (`client`): the project made from a chop carries it as its label. */
  client?: string;
}

/** The videoclip through the server (`…/songs/{track}/{variant}/chop/*`). The chop, the treatment and the cast live in the song's project: dashboards on the same song share them. */
export class ServerVideoclip implements VideoclipPort {
  constructor(
    private readonly api: VideoclipApi & Partial<Pick<ApiClient, 'streamUrl'>>,
    private readonly options: ServerVideoclipOptions = {},
  ) {}

  private loose<T>(method: 'get' | 'post' | 'put', path: string, extra: { body?: unknown; path?: Record<string, unknown>; query?: Record<string, unknown> } = {}): Observable<T> {
    return ((this.api[method] as unknown as Loose).call(this.api, path, extra) as Observable<T>).pipe(catchError((e) => throwError(() => failure(e))));
  }

  private call(method: 'get' | 'post' | 'put', path: string, song: SongRef, extra: { body?: unknown; path?: Record<string, unknown> } = {}): Observable<unknown> {
    const run = this.api[method] as unknown as Loose;
    return run
      .call(this.api, path, { path: { id: song.project, track: song.track, variant: song.variant, ...extra.path }, ...(extra.body !== undefined ? { body: extra.body } : {}) })
      .pipe(catchError((e) => throwError(() => failure(e))));
  }

  private direction(path: string, song: SongRef, body?: unknown, extra?: { path?: Record<string, unknown> }): Observable<Direction> {
    return this.call('post', `${BASE}${path}`, song, { ...(body !== undefined ? { body } : {}), ...extra }).pipe(map((raw) => toDirection(raw as RawDirection)));
  }

  load(song: SongRef): Observable<Clip> {
    const address = `/api/projects/${encodeURIComponent(song.project)}/artifacts/out/chop/${encodeURIComponent(song.track)}_v${song.variant + 1}/pieces.json`;
    return this.api.getBlobAt(address).pipe(
      switchMap(({ body }) => body.text()),
      map((text) => JSON.parse(text) as RawManifest | { manifest: RawManifest }),
      catchError((e) => (e instanceof ApiError && e.status === 404 ? of(null) : throwError(() => failure(e)))),
      switchMap((raw) => {
        if (!raw) return of<Clip>({ chop: null, direction: toDirection(null) });
        const manifest = 'manifest' in raw ? raw.manifest : raw;
        return this.call('get', `${BASE}/direction`, song).pipe(
          map((d) => toDirection(d as RawDirection)),
          catchError((e) => (e instanceof VideoclipFailed && e.kind === 'notFound' ? of(toDirection(null)) : throwError(() => e))),
          map((direction): Clip => ({ chop: toChop(manifest, `out/chop/${song.track}_v${song.variant + 1}`), direction })),
        );
      }),
    );
  }

  chop(song: SongRef, o: ChopOptions): Observable<Chop> {
    const body = {
      ...(o.way ? { way: o.way } : {}),
      ...(o.minSeconds !== undefined ? { min_seconds: o.minSeconds } : {}),
      ...(o.maxSeconds !== undefined ? { max_seconds: o.maxSeconds } : {}),
      ...(o.targetSeconds !== undefined ? { target_seconds: o.targetSeconds } : {}),
      ...(o.size ? { size: o.size } : {}),
      ...(o.fps !== undefined ? { fps: o.fps } : {}),
      ...(o.audio ? { audio: o.audio } : {}),
      ...(o.everySeconds !== undefined ? { every_seconds: o.everySeconds } : {}),
      ...(o.tail ? { tail: o.tail } : {}),
      ...(o.keepEdits ? { keep_edits: true } : {}),
    };
    return this.call('post', BASE, song, { body }).pipe(map((raw) => { const r = raw as { folder: string; words_piece?: string; manifest: RawManifest }; return toChop(r.manifest, r.folder, r.words_piece); }));
  }

  editChop(song: SongRef, edit: ChopEdit): Observable<Chop> {
    const body = { op: edit.op, piece: edit.piece, ...('at' in edit ? { at: edit.at } : {}), ...('noSnap' in edit && edit.noSnap ? { no_snap: true } : {}) };
    return this.call('post', `${BASE}/edit`, song, { body }).pipe(map((raw) => { const r = raw as { folder: string; manifest: RawManifest }; return toChop(r.manifest, r.folder); }));
  }

  editLines(song: SongRef, edit: ChopLineEdit): Observable<Chop> {
    const body = {
      op: edit.op,
      piece: edit.piece,
      ...('line' in edit ? { line: edit.line } : {}),
      ...('after' in edit ? { after: edit.after } : {}),
      ...('text' in edit ? { text: edit.text } : {}),
      ...('start' in edit && edit.start !== undefined && edit.end !== undefined ? { start: edit.start, end: edit.end } : {}),
    };
    return this.call('post', `${BASE}/lines`, song, { body }).pipe(map((raw) => { const r = raw as { folder: string; manifest: RawManifest }; return toChop(r.manifest, r.folder); }));
  }

  hearWords(song: SongRef, o: HearOptions = {}): Observable<HeardWords> {
    const body = o.separate === undefined || o.separate === 'auto' ? undefined : { separate: o.separate };
    const found: Observable<{ id: string; made: boolean }> = o.piece
      ? of({ id: o.piece, made: false })
      : this.pieceOf(song).pipe(
          map((id) => ({ id, made: false })),
          // The song has no piece to read its words from (it was deleted, or never made): one is made, which is quick (no assistant, no render), and its words are heard below.
          catchError((e: unknown) => (e instanceof VideoclipFailed && e.kind === 'notFound' && e.status === 0 ? this.makePiece(song) : throwError(() => e))),
        );
    return found.pipe(
      switchMap(({ id, made }) =>
        this.loose<RawMotionPiece>('post', `${PIECES}/{id}/transcribe`, { path: { id }, ...(body ? { body } : {}) }).pipe(
          map((piece): [RawMotionPiece, boolean] => [piece, made]),
          // a piece that lost its song says which one it was, so the screen can offer to delete it or to make a new one
          catchError((e: unknown) => throwError(() => (e instanceof VideoclipFailed && e.kind === 'songLost' ? new VideoclipFailed(e.kind, e.status, e.message, id) : e))),
        ),
      ),
      map(([piece, made]): HeardWords => {
        const source = piece.song_map?.words_source;
        return { piece: piece.id, ...(made ? { made: true } : {}), ...(source === 'heard' || source === 'heard-voice' ? { source } : {}), ...(piece.words_note ? { note: piece.words_note } : {}) };
      }),
    );
  }

  /** A piece of Music in motion made from the song, only to have somewhere to hear its words: the server's defaults, nothing rendered. */
  private makePiece(song: SongRef): Observable<{ id: string; made: boolean }> {
    return this.loose<{ id: string }>('post', PIECES, { body: { project: song.project, track_id: song.track, variant: song.variant } }).pipe(map((piece) => ({ id: piece.id, made: true })));
  }

  /**
   * The music-motion piece the chop reads its words from, when the page does not know it: of the pieces made from this song, newest first, the first whose words were heard (at most
   * five are read), or else the newest. None at all is a `notFound` that the server was never asked about (`status` 0).
   */
  private pieceOf(song: SongRef): Observable<string> {
    // The server filters by the song and sorts the newest first, so only the few that are looked at are read.
    return this.api.getPage(PIECES, { query: { project: song.project, track_id: song.track, variant: song.variant, sort: '-created_at', limit: PIECES_READ, offset: 0 } }).pipe(
      map((page) => page.items as unknown as RawMotionPiece[]),
      catchError((e) => throwError(() => failure(e))),
      switchMap((mine) => {
        if (!mine.length) return throwError(() => new VideoclipFailed('notFound', 0, 'no piece of this song'));
        return from(mine).pipe(
          concatMap((p) => this.loose<RawMotionPiece>('get', `${PIECES}/{id}`, { path: { id: p.id } })),
          first((p) => WORDS_HEARD.includes(p.song_map?.words_source ?? ''), undefined),
          map((heard) => heard?.id ?? mine[0].id),
        );
      }),
    );
  }

  writeTreatment(song: SongRef, idea: string, writer: Writer): Observable<Direction> {
    return this.direction('/treatment', song, { ...(idea.trim() ? { idea: idea.trim() } : {}), ...(writer.provider ? { provider: writer.provider } : {}), ...(writer.model ? { model: writer.model } : {}) });
  }

  saveTreatment(song: SongRef, edit: TreatmentEdit): Observable<Direction> {
    const body = { logline: edit.logline, look: edit.look, arc: edit.arc, cast: edit.cast.map((m) => ({ name: m.name, description: m.description, ...(m.singer ? { singer: true } : {}) })), approved: edit.approved };
    return this.call('put', `${BASE}/treatment`, song, { body }).pipe(map((raw) => toDirection(raw as RawDirection)));
  }

  /** Only what the person changed goes in the body: with nothing it is the body of before (`{}`). */
  drawReference(song: SongRef, member: string, options: DrawOptions = {}): Observable<Direction> {
    const body = { ...(options.prompt !== undefined ? { prompt: options.prompt } : {}), ...(options.model ? { model: options.model } : {}) };
    return this.direction('/cast/{name}/reference', song, body, { path: { name: member } });
  }

  /** The image models that draw from a text alone (`text_to_image`); a server that does not say, or does not answer, gives none and the card draws as before. */
  castModels(): Observable<CastModel[]> {
    return this.loose<{ image_models?: RawImageModel[] }>('get', '/api/generation/options').pipe(
      map((o) =>
        (o.image_models ?? [])
          .filter((m) => m.text_to_image === true)
          .map((m): CastModel => ({ id: m.id, name: m.name || m.id, available: m.available !== false, ...(m.reason ? { reason: m.reason } : {}), noAdult: m.no_adult === true })),
      ),
      catchError(() => of<CastModel[]>([])),
    );
  }

  /** The animation engines, from the generation options: each engine joins its tiers (draft, medium, high…), with the fastest and slowest estimate. Blender is not an engine of a videoclip. */
  animationEngines(): Observable<readonly AnimationEngine[]> {
    type Tier = { engine: string; available?: boolean; clip_seconds?: number; estimate?: number | null; audio?: boolean };
    return this.loose<{ video?: Tier[] }>('get', '/api/generation/options').pipe(
      map((o) => {
        const byEngine = new Map<string, Tier[]>();
        for (const t of o.video ?? []) if (t.engine && t.engine !== 'blender') byEngine.set(t.engine, [...(byEngine.get(t.engine) ?? []), t]);
        return [...byEngine].map(([id, tiers]): AnimationEngine => {
          const times = tiers.flatMap((t) => (typeof t.estimate === 'number' ? [t.estimate] : []));
          return {
            id,
            name: ENGINE_NAMES[id] ?? id,
            available: tiers.some((t) => t.available !== false),
            clipSeconds: Math.max(...tiers.map((t) => t.clip_seconds ?? 0)),
            ...(times.length ? { secondsFrom: Math.min(...times), secondsTo: Math.max(...times) } : {}),
            audio: tiers.some((t) => t.audio === true),
            completed: COMPLETED_ENGINES.includes(id),
          };
        });
      }),
      catchError(() => of<readonly AnimationEngine[]>([])),
    );
  }

  /** The providers the person can write with: every model installed in the built-in Ollama (smallest first, with its size, whether it fits and whether it would be slow on the CPU) and the text model saved for each other provider. */
  writers(): Observable<readonly WriterOption[]> {
    type Provider = { id: string; name: string; type: string; text_model?: string; builtin?: boolean; remote?: boolean; blocked?: boolean };
    type Installed = { default?: string; models?: { name: string; size_bytes?: number; fits?: boolean; slow_on_cpu?: boolean }[] };
    const providers$ = this.loose<{ providers?: Provider[] }>('get', '/api/providers').pipe(catchError(() => of<{ providers?: Provider[] }>({})));
    const installed$ = this.loose<Installed>('get', '/api/assist/models').pipe(catchError(() => of<Installed>({})));
    return forkJoin([providers$, installed$]).pipe(
      map(([p, i]) =>
        (p.providers ?? [])
          .filter((x) => x.blocked !== true)
          .flatMap((x): WriterOption[] =>
            x.builtin
              ? (i.models ?? []).map((m): WriterOption => ({
                  provider: x.id,
                  name: x.name,
                  model: m.name,
                  remote: false,
                  consented: false,
                  ...(m.size_bytes !== undefined ? { sizeBytes: m.size_bytes } : {}),
                  ...(m.fits !== undefined ? { fits: m.fits } : {}),
                  ...(m.slow_on_cpu ? { slowOnCpu: true } : {}),
                  isDefault: m.name === i.default,
                }))
              : x.text_model
                ? [{ provider: x.id, name: x.name, model: x.text_model, remote: x.remote === true, consented: false, isDefault: false }]
                : [],
          ),
      ),
    );
  }

  uploadReference(song: SongRef, member: string, file: Blob): Observable<Direction> {
    if (!PICTURE_TYPES.includes(file.type)) return throwError(() => new VideoclipFailed('refused', 0, 'the picture must be a png, jpeg or webp'));
    if (file.size > MAX_PICTURE) return throwError(() => new VideoclipFailed('tooBig', 0, 'the picture is over 10 MB'));
    return this.call('put', `${BASE}/cast/{name}/reference`, song, { body: file, path: { name: member } }).pipe(map((raw) => toDirection(raw as RawDirection)));
  }

  pieceAudio(song: SongRef, piece: ChopPiece): PieceAudio | null {
    if (!piece.audio) return null;
    const folder = `${encodeURIComponent(song.track)}_v${song.variant + 1}`;
    const url = this.api.urlOf(`/api/projects/${encodeURIComponent(song.project)}/artifacts/out/chop/${folder}/${encodeURIComponent(piece.audio)}`);
    return { url: this.options.withTicket ? this.options.withTicket(url) : url };
  }

  referenceUrl(song: SongRef, member: string, version: number): string {
    return this.api.urlOf(`/api/projects/${encodeURIComponent(song.project)}/songs/${encodeURIComponent(song.track)}/${song.variant}/chop/cast/${encodeURIComponent(member)}/reference?v=${version}`);
  }

  /** The picture is read with the token (the server takes `?ticket=` only on the events and some media, not on this route) and shown from an object address. */
  referencePicture(song: SongRef, member: string, version: number): Observable<string> {
    const address = `/api/projects/${encodeURIComponent(song.project)}/songs/${encodeURIComponent(song.track)}/${song.variant}/chop/cast/${encodeURIComponent(member)}/reference?v=${version}`;
    return this.api.getBlobAt(address).pipe(
      map(({ body }) => URL.createObjectURL(body)),
      catchError((e) => throwError(() => failure(e))),
    );
  }

  approveCast(song: SongRef): Observable<Direction> {
    return this.direction('/cast/approve', song);
  }

  writePrompts(song: SongRef, onlyMissing: boolean, writer: Writer): Observable<Direction> {
    return this.direction('/prompts', song, { ...(onlyMissing ? { only_missing: true } : {}), ...(writer.provider ? { provider: writer.provider } : {}), ...(writer.model ? { model: writer.model } : {}) });
  }

  editPrompts(song: SongRef, piece: number, edit: PromptsEdit): Observable<Direction> {
    const body = {
      ...(edit.imagePrompt !== undefined ? { image_prompt: edit.imagePrompt } : {}),
      ...(edit.videoPrompt !== undefined ? { video_prompt: edit.videoPrompt } : {}),
      ...(edit.camera !== undefined ? { camera: edit.camera } : {}),
      ...(edit.singerOnCamera !== undefined ? { singer_on_camera: edit.singerOnCamera } : {}),
      ...(edit.continuityNote !== undefined ? { continuity_note: edit.continuityNote } : {}),
    };
    return this.call('put', `${BASE}/prompts/{n}`, song, { body, path: { n: piece } }).pipe(map((raw) => toDirection(raw as RawDirection)));
  }

  writePromptsOf(song: SongRef, pieces: readonly number[], writer: Writer): Observable<Direction> {
    return this.direction('/prompts', song, { pieces: [...pieces], ...(writer.provider ? { provider: writer.provider } : {}), ...(writer.model ? { model: writer.model } : {}) });
  }

  rewritePrompts(song: SongRef, piece: number, instruction: string, writer: Writer): Observable<Direction> {
    return this.direction('/prompts/{n}/rewrite', song, { ...(instruction.trim() ? { instruction: instruction.trim() } : {}), ...(writer.provider ? { provider: writer.provider } : {}), ...(writer.model ? { model: writer.model } : {}) }, { path: { n: piece } });
  }

  project(song: SongRef, choices: ProjectChoices, dryRun: boolean): Observable<ProjectPlan> {
    const body = { ...projectBody(choices, dryRun), ...(this.options.client ? { client: this.options.client } : {}) };
    return this.call('post', `${BASE}/project`, song, { body }).pipe(map((raw) => toPlan(raw as RawProject)));
  }

  scenes(project: string): Observable<ProjectScenes> {
    return this.loose<Parameters<typeof toScenes>[0]>('get', '/api/projects/{id}/config', { path: { id: project } }).pipe(map(toScenes));
  }

  saveScenes(project: string, yaml: string): Observable<void> {
    return this.loose<unknown>('put', '/api/projects/{id}/config', { path: { id: project }, body: { yaml } }).pipe(map(() => undefined));
  }

  estimate(project: string, yaml: string): Observable<Estimate> {
    return this.loose<Parameters<typeof toEstimate>[0]>('post', '/api/estimate', { body: { yaml, project } }).pipe(map(toEstimate));
  }

  startRun(project: string, gpu?: string, plan?: GpuPlanChoice): Observable<string> {
    const body = { ...(gpu ? { gpu } : {}), ...(plan ? { gpu_plan: plan } : {}) };
    return this.loose<{ run: { id: string } }>('post', '/api/projects/{id}/runs', { path: { id: project }, body }).pipe(map((r) => r.run.id));
  }

  gpuPlan(project: string, plan?: GpuPlanChoice): Observable<GpuPlan | null> {
    type Card = { index?: number; total_vram_mb?: number; free_vram_mb?: number; speed_factor?: number; busy?: boolean };
    type Raw = { gpu?: string; plan?: { mode?: string; cards?: string[]; animate?: string[]; reason?: string; warnings?: string[] }; cards?: Card[] };
    const modes: readonly GpuPlanMode[] = ['single', 'scene', 'phase', 'none'];
    return this.loose<Raw>('get', '/api/projects/{id}/gpu-plan', { path: { id: project }, ...(plan ? { query: { gpu_plan: plan } } : {}) }).pipe(
      map((raw): GpuPlan | null => {
        const p = raw.plan;
        if (!p || !modes.includes(p.mode as GpuPlanMode)) return null;
        return {
          mode: p.mode as GpuPlanMode,
          cards: (p.cards ?? []).map(String),
          animate: (p.animate ?? []).map(String),
          reason: p.reason ?? '',
          warnings: p.warnings ?? [],
          gpu: raw.gpu ?? '',
          cardStates: (raw.cards ?? []).map((c) => ({ index: c.index ?? 0, totalVramMb: c.total_vram_mb ?? 0, freeVramMb: c.free_vram_mb ?? 0, busy: c.busy === true, ...(c.speed_factor !== undefined ? { speedFactor: c.speed_factor } : {}) })),
        };
      }),
      catchError(() => of<GpuPlan | null>(null)),
    );
  }

  gpus(): Observable<readonly Gpu[]> {
    type Card = { index: number; name: string; total_vram_mb?: number; free_vram_mb?: number; speed_factor?: number };
    return this.loose<{ gpus?: Card[] }>('get', '/api/environment').pipe(
      map((e) => (e.gpus ?? []).map((g): Gpu => ({ index: g.index, name: g.name, totalVramMb: g.total_vram_mb ?? 0, freeVramMb: g.free_vram_mb ?? 0, ...(g.speed_factor !== undefined ? { speedFactor: g.speed_factor } : {}) }))),
      catchError(() => of<readonly Gpu[]>([])),
    );
  }

  freeAssistantMemory(): Observable<readonly string[]> {
    return this.loose<{ unloaded?: string[] }>('post', '/api/environment/ollama/unload', { body: {} }).pipe(map((r) => r.unloaded ?? []));
  }

  watchRun(runId: string): Observable<RunProgress> {
    return new Observable<RunProgress>((out) => {
      let scenes: SceneProgress[] = [];
      const events: { type?: string; scene_id?: string; phase?: string }[] = [];
      let source: EventsLike | null = null;
      const url = this.api.streamUrl?.('/api/runs/{id}/events', { path: { id: runId } } as never);
      if (url && this.options.openEvents) {
        source = this.options.openEvents(url);
        source.onmessage = (e) => {
          try {
            events.push(JSON.parse(e.data));
            scenes = sceneProgress(events);
          } catch {
            // not a pipeline event: nothing to learn from it
          }
        };
      }
      const sub = timer(0, this.options.pollMs ?? 1500)
        .pipe(switchMap(() => this.loose<Parameters<typeof toRun>[0]>('get', '/api/runs/{id}', { path: { id: runId } })))
        .subscribe({
          next: (raw) => {
            const run = toRun(raw, scenes);
            out.next(run);
            if (finished(run.state)) out.complete();
          },
          error: (e) => out.error(e),
        });
      return () => {
        sub.unsubscribe();
        source?.close();
      };
    });
  }

  /** The address of a file of the project, with the ticket the server asks of what cannot send headers (`<video>`, `<img>`, a download). */
  fileUrl(project: string, path: string): string {
    const url = this.api.urlOf(`/api/projects/${encodeURIComponent(project)}/artifacts/${path.split('/').map(encodeURIComponent).join('/')}`);
    return this.options.withTicket ? this.options.withTicket(url) : url;
  }

  addressOf(path: string): string {
    const url = this.api.urlOf(path);
    return this.options.withTicket ? this.options.withTicket(url) : url;
  }

  piecesOf(song: SongRef): Observable<readonly SongPiece[]> {
    return this.videoclips(song, { limit: PIECES_READ_MAX, offset: 0, sort: '-created_at' }).pipe(map((page) => page.items.map((p) => ({ id: p.id, title: p.title }))));
  }

  videoclips(song: SongRef, query: VideoclipsQuery): Observable<VideoclipsPage> {
    return defer(() => this.api.getPage(PIECES, { query: { project: song.project, track_id: song.track, variant: song.variant, limit: query.limit, offset: query.offset, ...(query.q ? { q: query.q } : {}), ...(query.sort ? { sort: query.sort } : {}), ...(query.state ? { state: query.state } : {}) } })).pipe(
      map((page) => ({ items: page.items.map(toVideoclip), total: page.total })),
      catchError((e) => throwError(() => failure(e))),
    );
  }

  videoclipCounts(song: SongRef, q?: string): Observable<VideoclipCounts> {
    return this.loose<VideoclipCounts>('get', `${PIECES}/counts`, { query: { project: song.project, track_id: song.track, variant: song.variant, ...(q ? { q } : {}) } }).pipe(
      map((c) => ({ draft: c.draft, queued: c.queued, running: c.running, done: c.done, failed: c.failed, total: c.total })),
    );
  }

  makeVideoclip(song: SongRef): Observable<SongVideoclip> {
    return this.loose<RawVideoclip>('post', PIECES, { body: { project: song.project, track_id: song.track, variant: song.variant } }).pipe(map(toVideoclip));
  }

  deleteVideoclip(id: string): Observable<void> {
    return (this.api.delete as unknown as Loose).call(this.api, `${PIECES}/{id}`, { path: { id } }).pipe(
      map(() => undefined),
      catchError((e) => (e instanceof ApiError && e.status === 404 ? of(undefined) : throwError(() => failure(e)))),
    );
  }

  deleteChop(song: SongRef): Observable<void> {
    return (this.api.delete as unknown as Loose).call(this.api, BASE, { path: { id: song.project, track: song.track, variant: song.variant } }).pipe(
      map(() => undefined),
      catchError((e) => (e instanceof ApiError && e.status === 404 ? of(undefined) : throwError(() => failure(e)))),
    );
  }

  projectsOfSong(song: SongRef): Observable<readonly SongProject[]> {
    type Row = { id: string; name?: string; scene_count?: number; client?: string; kind?: string };
    return this.loose<Row[] | { projects?: Row[] }>('get', '/api/projects', { query: { managed: 'all', song_project: song.project, song_track: song.track, song_variant: song.variant } }).pipe(
      map((r) => (Array.isArray(r) ? r : (r.projects ?? [])).map((p): SongProject => ({ id: p.id, name: p.name || p.id, sceneCount: p.scene_count ?? 0, ...(p.client ? { client: p.client } : {}), ...(p.kind === 'story' ? { kind: 'story' } : {}) }))),
      catchError(() => of<readonly SongProject[]>([])),
    );
  }

  candidateProjects(): Observable<readonly SongProject[]> {
    type Row = { id: string; name?: string; mode?: string; scene_count?: number; client?: string; kind?: string; song?: unknown };
    return this.loose<Row[] | { projects?: Row[] }>('get', '/api/projects', { query: { managed: 'all' } }).pipe(
      map((r) =>
        (Array.isArray(r) ? r : (r.projects ?? []))
          .filter((p) => p.mode === 'video' && !p.song && !p.id.startsWith('api-'))
          .map((p): SongProject => ({ id: p.id, name: p.name || p.id, sceneCount: p.scene_count ?? 0, ...(p.client ? { client: p.client } : {}), ...(p.kind === 'story' ? { kind: 'story' } : {}) })),
      ),
      catchError(() => of<readonly SongProject[]>([])),
    );
  }

  /** The config of the project is read, `song_source` is written in it and it is saved: the server then lists it under that song. */
  linkProject(project: string, song: SongRef): Observable<void> {
    return this.scenes(project).pipe(
      concatMap((read) => {
        let yaml = read.yaml;
        yaml = setYamlPath(yaml, 'song_source.project', song.project);
        yaml = setYamlPath(yaml, 'song_source.track', song.track);
        yaml = setYamlPath(yaml, 'song_source.variant', song.variant);
        return this.saveScenes(project, yaml);
      }),
    );
  }

  setLyrics(project: string, lyrics: PieceLyrics, pieces?: Readonly<Record<number, PieceLyrics>>, from?: LyricsFrom): Observable<LyricsResult> {
    type Raw = { lyrics_file?: boolean; pieces?: { n: number; lyrics: PieceLyrics }[]; warnings?: string[] };
    return this.loose<Raw>('post', '/api/projects/{id}/lyrics', { path: { id: project }, body: { lyrics, ...(pieces && Object.keys(pieces).length ? { pieces } : {}), ...(from ? { from } : {}) } }).pipe(
      map((r): LyricsResult => ({ lyricsFile: r.lyrics_file === true, pieces: r.pieces ?? [], warnings: r.warnings ?? [] })),
    );
  }

  deleteProject(id: string): Observable<void> {
    return (this.api.delete as unknown as Loose).call(this.api, '/api/projects/{id}', { path: { id } }).pipe(
      map(() => undefined),
      catchError((e) => (e instanceof ApiError && e.status === 404 ? of(undefined) : throwError(() => failure(e)))),
    );
  }

  useClips(piece: string, project: string, replace: boolean): Observable<void> {
    return this.loose<unknown>('post', '/api/music-motion/pieces/{id}/video/from-project', { path: { id: piece }, body: { project, ...(replace ? { replace: true } : {}) } }).pipe(map(() => undefined));
  }

  cacheBytes(project: string): Observable<number | null> {
    return this.loose<{ cache_bytes?: number }>('get', '/api/projects/{id}', { path: { id: project } }).pipe(map((p) => p.cache_bytes ?? null));
  }

  freeCache(project: string, unused: boolean): Observable<CacheFreed> {
    return (this.api.post as unknown as Loose).call(this.api, '/api/projects/{id}/cache/clean', { path: { id: project }, body: unused ? { unused: true } : {} }).pipe(
      map((raw) => toFreed(raw as { freed_bytes: number; cache_bytes: number })),
      catchError((e) => throwError(() => failure(e))),
    );
  }

  freeAllCache(unused: boolean): Observable<CacheFreedAll> {
    return (this.api.post as unknown as Loose).call(this.api, '/api/cache/clean', { body: { all: true, ...(unused ? { unused: true } : {}) } }).pipe(
      map((raw) => toFreedAll(raw as Parameters<typeof toFreedAll>[0])),
      catchError((e) => throwError(() => failure(e))),
    );
  }
}

