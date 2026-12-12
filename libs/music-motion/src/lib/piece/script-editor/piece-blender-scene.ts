import { AnimationFailure, type AnimationPort } from '@lab/animation-core';
import { type BlenderScenePort, SceneFailed, type SceneContext, type SceneDescription, type SceneWritten } from '@lab/blender-scene-kit';
import { type Observable, catchError, map, of, throwError } from 'rxjs';

import type { Texts } from '../../core/texts';

/**
 * The 3D scene block of a piece of the script: the description lives in the script the editor holds, so nothing is read here; the writer and the frame take the description the block holds (the server draws and
 * checks it for the length of the piece, the song's tempo and design) and nothing is saved until the script is. `scope` is the id of the script piece.
 */
export class PieceBlenderScene implements BlenderScenePort {
  constructor(
    private readonly animation: Pick<AnimationPort, 'writeScenePiece' | 'sceneFrame'>,
    /** The id of the piece (not of the script piece) the script belongs to. */
    private readonly pieceId: () => string,
    private readonly t: Pick<Texts['script'], 'sceneNotSaved'>,
  ) {}

  load(): Observable<SceneDescription | null> {
    return of(null);
  }

  write(context: SceneContext, idea: string, current: Record<string, unknown> | null): Observable<SceneWritten> {
    const call = this.animation.writeScenePiece?.(this.pieceId(), context.scope, { idea, ...(current ? { description: current } : {}) });
    if (!call) return throwError(() => new SceneFailed(503, ''));
    return call.pipe(
      map((a): SceneWritten => ({ description: a.description as Record<string, unknown>, ...(a.resolved ? { resolved: a.resolved as Record<string, unknown> } : {}), provider: a.provider, model: a.model, attempts: a.attempts })),
      catchError((e) => throwError(() => this.failure(e, 'write'))),
    );
  }

  save(_context: SceneContext, description: Record<string, unknown>): Observable<SceneDescription> {
    return of({ description });
  }

  preview(context: SceneContext, description: Record<string, unknown>, t: number): Observable<Blob> {
    const call = this.animation.sceneFrame?.(this.pieceId(), context.scope, { description, t });
    if (!call) return throwError(() => new SceneFailed(503, ''));
    return call.pipe(catchError((e) => throwError(() => this.failure(e, 'preview'))));
  }

  /** What the block reads: the status of the server's answer and its words. A piece the server does not have says to save the script first. */
  private failure(e: unknown, call: 'write' | 'preview'): unknown {
    if (!(e instanceof AnimationFailure)) return e;
    switch (e.kind) {
      case 'refused':
        return new SceneFailed(call === 'write' ? 422 : 400, e.reason);
      case 'busy':
        return new SceneFailed(409, e.reason);
      case 'unavailable':
        return new SceneFailed(503, e.reason);
      case 'missing':
        return new SceneFailed(400, this.t.sceneNotSaved);
      default:
        return new SceneFailed(0, e.reason);
    }
  }
}
