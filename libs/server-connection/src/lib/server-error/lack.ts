/**
 * What a request is refused for lack of: the refusal carries it in `reason` and `values`. The screens keep the server's sentence
 * alone, so the code is remembered under it, for the notice that shows the sentence to say it in its language.
 */
export interface Lack {
  readonly code: string;
  readonly values?: Readonly<Record<string, unknown>>;
}

const LACKS = ['memory', 'disk_full', 'not_installed', 'engine_unavailable', 'file_unreadable'];
const remembered = new Map<string, Lack>();

/** The lack in the body of a refusal (its `error`), or null when it is refused for something else. */
export function rememberLack(refusal: unknown): Lack | null {
  const e = refusal as { message?: unknown; reason?: unknown; values?: Readonly<Record<string, unknown>> } | null | undefined;
  if (typeof e?.reason !== 'string' || !LACKS.includes(e.reason)) return null;
  const lack: Lack = { code: e.reason, ...(e.values ? { values: e.values } : {}) };
  if (typeof e.message === 'string') remembered.set(e.message, lack);
  return lack;
}

export const recalledLack = (sentence: string): Lack | undefined => remembered.get(sentence);
