import type { StepId } from '../../../core/texts';

/** What the launch summary reads of the steps before the Render step. */
export interface CheckFacts {
  /** The pieces of the Cut whose words were not sung as written. */
  doubtful: readonly number[];
  /** The pieces the Prompts step asks to look at. */
  review: readonly number[];
  /** The server's words for the first of them, when it says. */
  reviewSample?: string;
  /** The pieces written by the fallback. */
  fallback: readonly number[];
  /** There is a treatment and it is not approved (false when there is none or it is approved). */
  treatmentPending: boolean;
  /** The continuity needs the cast approved and it is not. */
  castPending: boolean;
  /** The warnings of the sharing plan. */
  sharingWarnings: readonly string[];
  /** The server's words when it refused the estimate. */
  estimateRefused: string | null;
}

export type CheckKind = 'doubtful' | 'review' | 'fallback' | 'treatment' | 'cast' | 'sharing' | 'estimate';

/** One thing that may be wrong, and where to go to see it: a step, and the first piece concerned when the step can show it. `render` is the Render step itself. */
export interface Check {
  kind: CheckKind;
  step: StepId;
  count?: number;
  piece?: number;
  /** The server's words. */
  message?: string;
}

const first = (list: readonly number[]): number | undefined => (list.length ? list[0] : undefined);

/** The list of what may be wrong before the run, in the order of the steps; empty is "nothing to check". They are warnings: none of them stops a run. */
export function checksOf(f: CheckFacts): Check[] {
  const out: Check[] = [];
  if (f.doubtful.length) out.push({ kind: 'doubtful', step: 'chop', count: f.doubtful.length, piece: first(f.doubtful) });
  if (f.treatmentPending) out.push({ kind: 'treatment', step: 'treatment' });
  if (f.castPending) out.push({ kind: 'cast', step: 'cast' });
  if (f.review.length) out.push({ kind: 'review', step: 'prompts', count: f.review.length, piece: first(f.review), ...(f.reviewSample ? { message: f.reviewSample } : {}) });
  if (f.fallback.length) out.push({ kind: 'fallback', step: 'prompts', count: f.fallback.length, piece: first(f.fallback) });
  f.sharingWarnings.forEach((message) => out.push({ kind: 'sharing', step: 'render', message }));
  if (f.estimateRefused) out.push({ kind: 'estimate', step: 'render', message: f.estimateRefused });
  return out;
}
