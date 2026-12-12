import { ApiError, type ApiClient } from '@lab/api-client';
import { SceneFailed, type BlenderScenePort, type SceneContext, type SceneDescription, type SceneWritten } from '@lab/blender-scene-kit';
import { type Observable, catchError, map, of, throwError } from 'rxjs';

/** What the port uses of the API client: the writer and the preview, neither of which needs a project. */
export type SceneApi = Pick<ApiClient, 'post' | 'postBlob'>;

const failed = (e: unknown): Observable<never> => throwError(() => (e instanceof ApiError ? new SceneFailed(e.status, e.message) : e));

/**
 * The 3D scene of a single request (`POST /api/generations` with the option `blender`): nothing is stored on the server until the video is asked
 * for, so the description lives in the page and the writer and the preview are the ones that need no project (`/api/blender/descriptions`,
 * `/api/blender/preview`). Keeping a hand-written description only accepts it here; the preview and the request check it, naming each fault by its place.
 */
export class ServerBlenderScene implements BlenderScenePort {
  constructor(private readonly api: SceneApi) {}

  load(): Observable<SceneDescription | null> {
    return of(null);
  }

  write(context: SceneContext, idea: string, current: Record<string, unknown> | null): Observable<SceneWritten> {
    return this.api.post('/api/blender/descriptions', { body: { idea, seconds: context.seconds, aspect_ratio: context.aspectRatio as '16:9', ...(current ? { description: current } : {}) } }).pipe(
      map((a): SceneWritten => ({ description: (a.description ?? {}) as Record<string, unknown>, resolved: a.resolved as Record<string, unknown> | undefined, provider: a.provider ?? '', model: a.model ?? '', attempts: a.attempts ?? 1 })),
      catchError(failed),
    );
  }

  save(_context: SceneContext, description: Record<string, unknown>): Observable<SceneDescription> {
    return of({ description });
  }

  preview(context: SceneContext, description: Record<string, unknown>, t: number): Observable<Blob> {
    return this.api.postBlob('/api/blender/preview', { body: { description, t, seconds: context.seconds, aspect_ratio: context.aspectRatio as '16:9' } }).pipe(
      map((r) => r.body),
      catchError(failed),
    );
  }
}
