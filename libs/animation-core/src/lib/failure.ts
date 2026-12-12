import { ApiError } from '@lab/api-client';

/**
 * Why a call to the server did not work, by what the screen does about it:
 * - `refused`: the server looked at the request and said no, with the reason (422, 400, and 403 for what comes with the program);
 * - `busy`: the piece is being drawn (409);
 * - `unavailable`: the server cannot draw now, for instance with no browser (503);
 * - `missing`: the piece or song is gone (404);
 * - `other`: anything else, or the server did not answer.
 */
export type FailureKind = 'refused' | 'busy' | 'unavailable' | 'missing' | 'other';

export class AnimationFailure extends Error {
  constructor(
    readonly kind: FailureKind,
    /** The server's own words, as it wrote them. */
    readonly reason: string,
    /** The code of the server's error body (`content_not_allowed`, `conflict`…), when it sent one. */
    readonly code?: string,
  ) {
    super(reason);
    this.name = 'AnimationFailure';
  }
}

// a 403 is the server refusing to change what comes with the program (a character of the library): a refusal with its reason
const KINDS: Record<number, FailureKind> = { 400: 'refused', 403: 'refused', 404: 'missing', 409: 'busy', 422: 'refused', 503: 'unavailable' };

/** The failure an error is. A 401 is not turned into one: the connection box deals with it, so it passes through. */
export function failureOf(e: unknown): unknown {
  if (e instanceof AnimationFailure) return e;
  if (e instanceof ApiError) return e.status === 401 ? e : new AnimationFailure(KINDS[e.status] ?? 'other', e.message, e.code === 'unknown' ? undefined : e.code);
  return new AnimationFailure('other', e instanceof Error ? e.message : String(e));
}
