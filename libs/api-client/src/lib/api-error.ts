import type { components } from './generated/schema';

type ErrorBody = components['schemas']['Error'];
/** The codes the contract lists, or `unknown` when the answer was not the contract's error body (no server, a proxy). */
export type ApiErrorCode = NonNullable<NonNullable<ErrorBody['error']>['code']> | 'unknown';

/** What a failed call throws: the contract's error (`code`, `message`, `reason?`) and the HTTP status (0: no answer). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    message: string,
    readonly reason?: string,
    /** The seconds of a video the error is about (`describe_minor` of a video). */
    readonly ranges?: readonly { readonly start: number; readonly end: number }[],
    /** The figures `message` carries, for a screen that says it in its own words from `reason`. */
    readonly values?: Readonly<Record<string, number>>,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Builds the error from the body of a failed answer, whatever it holds. */
  static from(status: number, body: unknown, fallbackMessage: string): ApiError {
    const e = (body as ErrorBody | null | undefined)?.error;
    if (e && typeof e.message === 'string') {
      return new ApiError(status, (e.code ?? 'unknown') as ApiErrorCode, e.message, e.reason, (e as { ranges?: ApiError['ranges'] }).ranges, (e as { values?: ApiError['values'] }).values);
    }
    return new ApiError(status, 'unknown', fallbackMessage);
  }
}
