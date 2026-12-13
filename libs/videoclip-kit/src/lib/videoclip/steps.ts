import type { Clip } from '../port/model';
import { STEPS, type Need, type StepId } from '../core/texts';

export type StepState = 'done' | 'todo' | 'waiting' | 'optional';

export interface StepInfo {
  id: StepId;
  state: StepState;
  /** The step can be pressed: its earlier steps that are not optional are finished. A finished step is always pressable, so the person can go back. */
  enabled: boolean;
  /** What the step waits for, when it cannot be done yet. */
  need?: Need;
}

/**
 * Where each step of the flow stands, from what the server holds. The order is a chain that skips what is optional: the chop opens the treatment, and the
 * approved treatment opens the cast, the prompts, the project and the render. The cast only matters for the continuity `cast` and `continuous` and the project
 * writes the prompts that are missing, so neither blocks what comes after. A step that cannot be pressed yet says what it waits for.
 */
export function stepsOf(clip: Clip, projectMade = false): StepInfo[] {
  const { chop, direction } = clip;
  const treatment = direction.treatment;
  const prompted = chop !== null && direction.prompts.length >= chop.pieces.length && chop.pieces.length > 0;
  const hasCast = (treatment?.cast.length ?? 0) > 0;
  /** What stops the steps that need the approved treatment, in the order the person meets it. */
  const missing: Need | undefined = !chop ? 'chop' : !treatment ? 'treatment' : !treatment.approved ? 'approved' : undefined;
  const open = (id: StepId, state: StepState): StepInfo => ({ id, state, enabled: true });
  const locked = (id: StepId, need: Need): StepInfo => ({ id, state: 'waiting', enabled: false, need });
  const info = (id: StepId): StepInfo => {
    switch (id) {
      case 'chop':
        return open(id, chop ? 'done' : 'todo');
      case 'treatment':
        return chop ? open(id, treatment?.approved ? 'done' : 'todo') : locked(id, 'chop');
      case 'cast':
        if (missing) return locked(id, missing === 'chop' ? 'treatment' : missing);
        return open(id, hasCast && treatment?.castApproved ? 'done' : 'optional');
      case 'prompts':
        if (missing) return locked(id, missing === 'treatment' ? 'approved' : missing);
        return open(id, prompted ? 'done' : 'todo');
      case 'project':
        return missing ? locked(id, missing) : open(id, projectMade ? 'done' : 'todo');
      case 'render':
        return missing ? locked(id, missing) : open(id, 'todo');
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
