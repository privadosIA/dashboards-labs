import { ApiError, type ApiClient } from '@lab/api-client';
import { Observable, catchError, map, of, switchMap, throwError, timer } from 'rxjs';

import type { SongRef } from '../song/song-ref';
import { finished, type CacheFreed, type CacheFreedAll, type Chop, type ChopOptions, type Clip, type Direction, type Estimate, type ProjectChoices, type ProjectPlan, type ProjectScenes, type RunProgress, type SceneProgress, type SongPiece } from './model';
import { VideoclipFailed, type PromptsEdit, type TreatmentEdit, type VideoclipPort, type Writer } from './port';
import { projectBody, sceneProgress, toChop, toDirection, toEstimate, toFreed, toFreedAll, toPlan, toRun, toScenes, type RawDirection, type RawManifest, type RawProject } from './server.mapping';

/** What the adapter uses of the API client. The contract describes most answers of the videoclip in prose, so they are read as JSON and typed in `server.mapping`. */
export type VideoclipApi = Pick<ApiClient, 'get' | 'post' | 'put' | 'getBlobAt' | 'urlOf'>;

const MAX_PICTURE = 10 * 1024 * 1024;
const PICTURE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const BASE = '/api/projects/{id}/songs/{track}/{variant}/chop';

/** A call the typed client cannot spell (the answer is prose in the contract, the body is a file): the same client, called loosely. */
type Loose = (path: string, options?: { path?: Record<string, unknown>; body?: unknown }) => Observable<unknown>;

/** The server's refusal as the screens read it: its own words, with what kind of refusal it was. */
export function failure(e: unknown): VideoclipFailed {
  if (e instanceof VideoclipFailed) return e;
  if (!(e instanceof ApiError)) return new VideoclipFailed('unreachable', 0, e instanceof Error ? e.message : String(e));
  const kind = e.status === 404 ? 'notFound' : e.status === 409 ? 'busy' : e.status === 413 ? 'tooBig' : e.status === 0 ? 'unreachable' : e.status === 503 || e.status === 502 ? 'unavailable' : 'refused';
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
}

/** The videoclip through the server (`…/songs/{track}/{variant}/chop/*`). The chop, the treatment and the cast live in the song's project: dashboards on the same song share them. */
export class ServerVideoclip implements VideoclipPort {
  constructor(
    private readonly api: VideoclipApi & Partial<Pick<ApiClient, 'streamUrl'>>,
    private readonly options: ServerVideoclipOptions = {},
  ) {}

  private loose<T>(method: 'get' | 'post' | 'put', path: string, extra: { body?: unknown; path?: Record<string, unknown> } = {}): Observable<T> {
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
    return this.call('post', BASE, song, { body }).pipe(map((raw) => { const r = raw as { folder: string; manifest: RawManifest }; return toChop(r.manifest, r.folder); }));
  }

  writeTreatment(song: SongRef, idea: string, writer: Writer): Observable<Direction> {
    return this.direction('/treatment', song, { ...(idea.trim() ? { idea: idea.trim() } : {}), ...(writer.provider ? { provider: writer.provider } : {}), ...(writer.model ? { model: writer.model } : {}) });
  }

  saveTreatment(song: SongRef, edit: TreatmentEdit): Observable<Direction> {
    const body = { logline: edit.logline, look: edit.look, arc: edit.arc, cast: edit.cast.map((m) => ({ name: m.name, description: m.description, ...(m.singer ? { singer: true } : {}) })), approved: edit.approved };
    return this.call('put', `${BASE}/treatment`, song, { body }).pipe(map((raw) => toDirection(raw as RawDirection)));
  }

  drawReference(song: SongRef, member: string): Observable<Direction> {
    return this.direction('/cast/{name}/reference', song, {}, { path: { name: member } });
  }

  uploadReference(song: SongRef, member: string, file: Blob): Observable<Direction> {
    if (!PICTURE_TYPES.includes(file.type)) return throwError(() => new VideoclipFailed('refused', 0, 'the picture must be a png, jpeg or webp'));
    if (file.size > MAX_PICTURE) return throwError(() => new VideoclipFailed('tooBig', 0, 'the picture is over 10 MB'));
    return this.call('put', `${BASE}/cast/{name}/reference`, song, { body: file, path: { name: member } }).pipe(map((raw) => toDirection(raw as RawDirection)));
  }

  referenceUrl(song: SongRef, member: string, version: number): string {
    return this.api.urlOf(`/api/projects/${encodeURIComponent(song.project)}/songs/${encodeURIComponent(song.track)}/${song.variant}/chop/cast/${encodeURIComponent(member)}/reference?v=${version}`);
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

  rewritePrompts(song: SongRef, piece: number, instruction: string, writer: Writer): Observable<Direction> {
    return this.direction('/prompts/{n}/rewrite', song, { ...(instruction.trim() ? { instruction: instruction.trim() } : {}), ...(writer.provider ? { provider: writer.provider } : {}), ...(writer.model ? { model: writer.model } : {}) }, { path: { n: piece } });
  }

  project(song: SongRef, choices: ProjectChoices, dryRun: boolean): Observable<ProjectPlan> {
    return this.call('post', `${BASE}/project`, song, { body: projectBody(choices, dryRun) }).pipe(map((raw) => toPlan(raw as RawProject)));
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

  startRun(project: string): Observable<string> {
    return this.loose<{ run: { id: string } }>('post', '/api/projects/{id}/runs', { path: { id: project }, body: {} }).pipe(map((r) => r.run.id));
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

  fileUrl(project: string, path: string): string {
    return this.api.urlOf(`/api/projects/${encodeURIComponent(project)}/artifacts/${path.split('/').map(encodeURIComponent).join('/')}`);
  }

  piecesOf(song: SongRef): Observable<readonly SongPiece[]> {
    return this.loose<{ id: string; title?: string; source?: { project: string; track_id: string; variant: number } }[]>('get', '/api/music-motion/pieces').pipe(
      map((list) => list.filter((p) => p.source?.project === song.project && p.source.track_id === song.track && p.source.variant === song.variant).map((p) => ({ id: p.id, title: p.title ?? p.id }))),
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

