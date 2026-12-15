import type { Chop, Direction, Estimate, GpuPlan, GpuPlanMode, ProjectScenes } from '../../../port/model';
import { checksOf, type Check } from './checks';
import { continuityOf, summarise, type ContinuityReading, type SceneCounts } from './summarise';

/** Everything the launch dialog says, as facts: the dialog only words them. */
export interface LaunchFacts {
  counts: SceneCounts;
  imageModel?: string;
  animationEngine?: string;
  retouchModel?: string;
  continuity: ContinuityReading;
  lyricsIn: boolean;
  /** The person chose cards by hand: `all`, or the indexes. Null: the server decides. */
  cardsByHand: 'all' | readonly number[] | null;
  /** What the server's plan would do (null when the person chose by hand, or the server gave no plan). */
  sharing: { mode: GpuPlanMode; animates: readonly number[]; busy: readonly number[] } | null;
  estimate: { state: 'pending' } | { state: 'none' } | { state: 'ready'; seconds: number; source: Estimate['source']; cachedPhases: number };
  checks: Check[];
}

export interface FactsInput {
  project: string;
  opened: ProjectScenes;
  /** What the Project step made in this session. */
  made: { id: string; choices?: { continuity?: 'look' | 'cast' | 'continuous' | 'keyframes' } } | null;
  /** The cards as the step's combo has them: empty (Automatic), `all`, or one index. */
  gpuChoice: string;
  gpuValue: string | undefined;
  plan: GpuPlan | null;
  estimate: Estimate | null;
  estimating: boolean;
  estimateRefused: string | null;
  chop: Chop | null;
  direction: Direction;
}

/** Reads the facts of the dialog from what the steps already hold: nothing is asked of the server for them. */
export function launchFacts(i: FactsInput): LaunchFacts {
  const counts = summarise(i.opened.scenes, i.opened.animated ?? 0);
  const continuity = continuityOf(i.opened.scenes, i.made, i.project);
  const byHand = i.gpuValue !== undefined;
  const cardsByHand: LaunchFacts['cardsByHand'] = !byHand ? null : i.gpuChoice === 'all' ? 'all' : (i.gpuValue as string).split(',').map(Number);
  const plan = !byHand && i.plan ? i.plan : null;
  const treatment = i.direction.treatment;
  const needsCast = continuity.exact ? continuity.continuity !== 'look' : continuity.read !== 'look';
  const review = [...(i.direction.reviewPieces ?? [])];
  const sample = review.length ? i.direction.prompts.find((p) => p.n === review[0])?.review?.[0] : undefined;
  return {
    counts,
    ...(i.opened.imageModel ? { imageModel: i.opened.imageModel } : {}),
    ...(i.opened.animationEngine ? { animationEngine: i.opened.animationEngine } : {}),
    ...(i.opened.retouchModel ? { retouchModel: i.opened.retouchModel } : {}),
    continuity,
    lyricsIn: i.opened.lyricsIn === true,
    cardsByHand,
    sharing: plan ? { mode: plan.mode, animates: plan.animate.map(Number), busy: plan.cardStates.filter((c) => c.busy).map((c) => c.index) } : null,
    estimate: i.estimating ? { state: 'pending' } : i.estimate ? { state: 'ready', seconds: i.estimate.seconds, source: i.estimate.source, cachedPhases: i.estimate.cachedPhases } : { state: 'none' },
    checks: checksOf({
      doubtful: (i.chop?.pieces ?? []).filter((p) => p.doubtful).map((p) => p.n),
      review,
      ...(sample ? { reviewSample: sample } : {}),
      fallback: i.direction.prompts.filter((p) => p.by === 'fallback').map((p) => p.n),
      treatmentPending: treatment !== null && !treatment.approved,
      castPending: needsCast && treatment !== null && !treatment.castApproved,
      sharingWarnings: plan?.warnings ?? [],
      estimateRefused: i.estimateRefused,
    }),
  };
}
