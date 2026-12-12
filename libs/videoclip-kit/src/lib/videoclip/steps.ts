import type { Clip } from '../port/model';
import { STEPS, type Need, type StepId } from '../core/texts';

export type StepState = 'done' | 'todo' | 'waiting' | 'optional';

export interface StepInfo {
  id: StepId;
  state: StepState;
  /** What the step waits for, when it cannot be done yet. */
  need?: Need;
}

/**
 * Where each step of the flow stands, from what the server holds. A step that depends on an earlier one says what is missing instead of failing:
 * the treatment needs a chop, the prompts an approved treatment. The cast only matters for the continuity `cast` and `continuous`, so it is optional;
 * it is offered once the treatment has characters.
 */
export function stepsOf(clip: Clip): StepInfo[] {
  const { chop, direction } = clip;
  const treatment = direction.treatment;
  const prompted = chop !== null && direction.prompts.length >= chop.pieces.length && chop.pieces.length > 0;
  const hasCast = (treatment?.cast.length ?? 0) > 0;
  const info = (id: StepId): StepInfo => {
    switch (id) {
      case 'chop':
        return { id, state: chop ? 'done' : 'todo' };
      case 'treatment':
        return chop ? { id, state: treatment?.approved ? 'done' : 'todo' } : { id, state: 'waiting', need: 'chop' };
      case 'cast':
        if (!treatment) return { id, state: 'waiting', need: 'treatment' };
        return hasCast ? { id, state: treatment.castApproved ? 'done' : 'optional' } : { id, state: 'optional' };
      case 'prompts':
        if (!chop) return { id, state: 'waiting', need: 'chop' };
        if (!treatment?.approved) return { id, state: 'waiting', need: 'approved' };
        return { id, state: prompted ? 'done' : 'todo' };
      case 'project':
        return chop ? { id, state: 'todo' } : { id, state: 'waiting', need: 'chop' };
      case 'render':
        return chop ? { id, state: 'todo' } : { id, state: 'waiting', need: 'chop' };
    }
  };
  return STEPS.map(info);
}

/** The first step with something left to do: where the page opens a song that already has some of the flow done. */
export function firstOpen(clip: Clip): StepId {
  const steps = stepsOf(clip);
  const open = steps.find((s) => s.state === 'todo' && s.id !== 'project' && s.id !== 'render');
  return open?.id ?? 'project';
}
