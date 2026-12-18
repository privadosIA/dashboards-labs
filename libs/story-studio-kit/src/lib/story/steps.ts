import type { Story, StoryStep } from '@lab/story-kit';

/** The steps of the bar, in the order the person walks them. The server has ten values of `next`; the bar groups them in seven. */
export const BAR = ['story', 'treatment', 'beats', 'cast', 'voices', 'prompts', 'film'] as const;
export type BarId = (typeof BAR)[number];

/** The step of the bar each value of `next` belongs to: writing and approving the treatment are one step, the pictures of the cast and of the costumes too. */
export const BAR_OF: Record<StoryStep, BarId> = {
  story: 'story',
  treatment: 'treatment',
  'approve-treatment': 'treatment',
  beats: 'beats',
  'approve-beats': 'beats',
  cast: 'cast',
  costumes: 'cast',
  voices: 'voices',
  prompts: 'prompts',
  project: 'film',
};

export type StepState = 'done' | 'todo' | 'waiting';

export interface StepInfo {
  id: BarId;
  /** `done` the server went past it, `todo` the one it asks for, `waiting` the ones after. */
  state: StepState;
  /** The step can be pressed: the server has reached it. A step that was done is always pressable, so the person can go back. */
  enabled: boolean;
  /** What the step waits for, when it cannot be pressed yet: the step that has to be finished first. */
  need?: BarId;
}

/** The step the server asks for now; `story` when there is no story. */
export function currentOf(story: Story | null): BarId {
  return story ? BAR_OF[story.next] : 'story';
}

/** Where each step of the bar stands, from the one answer of the server. */
export function stepsOf(story: Story | null): StepInfo[] {
  const current = currentOf(story);
  const at = BAR.indexOf(current);
  return BAR.map((id, i) => (i < at ? { id, state: 'done', enabled: true } : i === at ? { id, state: 'todo', enabled: true } : { id, state: 'waiting', enabled: false, need: current }));
}
