import { ApiError } from '@lab/api-client';

import { AnimationFailure, failureOf } from './failure';

const error = (status: number, message = 'the reason') => new ApiError(status, 'unknown', message);

describe('failureOf', () => {
  it('sorts the server\'s statuses by what the screen does, keeping its words', () => {
    const cases: [number, string][] = [[422, 'refused'], [400, 'refused'], [403, 'refused'], [409, 'busy'], [503, 'unavailable'], [404, 'missing'], [500, 'other']];
    for (const [status, kind] of cases) {
      const failure = failureOf(error(status, `reason ${status}`)) as AnimationFailure;
      expect(failure).toBeInstanceOf(AnimationFailure);
      expect(failure.kind).toBe(kind);
      expect(failure.reason).toBe(`reason ${status}`);
    }
  });

  it('says a 403 (what comes with the program cannot be changed) is a refusal with the server\'s reason, not an unanswered call', () => {
    const failure = failureOf(error(403, 'the character "bot" comes with the program: it cannot be changed')) as AnimationFailure;
    expect(failure.kind).toBe('refused');
    expect(failure.reason).toContain('comes with the program');
  });

  it('lets a 401 through, because the connection box deals with it', () => {
    const e = error(401);
    expect(failureOf(e)).toBe(e);
  });

  it('keeps a failure it already is and makes one of anything else', () => {
    const own = new AnimationFailure('busy', 'wait');
    expect(failureOf(own)).toBe(own);
    expect(failureOf(new Error('offline'))).toMatchObject({ kind: 'other', reason: 'offline' });
    expect(failureOf('boom')).toMatchObject({ kind: 'other', reason: 'boom' });
  });
});
