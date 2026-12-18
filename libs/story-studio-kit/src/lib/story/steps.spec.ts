import { STORY_STEPS, type Story, type StoryStep } from '@lab/story-kit';

import { BAR, BAR_OF, currentOf, stepsOf } from './steps';

const story = (next: StoryStep): Story => ({ input: null, treatment: null, plan: null, voices: {}, prompts: {}, missingVoices: [], score: null, shots: [], seconds: 0, faults: [], warnings: [], next, working: null });

describe('the step bar', () => {
  it('maps each of the ten values of `next` to one of the seven steps', () => {
    expect(STORY_STEPS.map((n) => [n, BAR_OF[n]])).toEqual([
      ['story', 'story'],
      ['treatment', 'treatment'],
      ['approve-treatment', 'treatment'],
      ['beats', 'beats'],
      ['approve-beats', 'beats'],
      ['cast', 'cast'],
      ['costumes', 'cast'],
      ['voices', 'voices'],
      ['prompts', 'prompts'],
      ['project', 'film'],
    ]);
    expect(BAR).toHaveLength(7);
  });

  it('asks for the story when there is none', () => {
    expect(currentOf(null)).toBe('story');
    expect(stepsOf(null).map((s) => [s.id, s.state, s.enabled])).toEqual([
      ['story', 'todo', true],
      ['treatment', 'waiting', false],
      ['beats', 'waiting', false],
      ['cast', 'waiting', false],
      ['voices', 'waiting', false],
      ['prompts', 'waiting', false],
      ['film', 'waiting', false],
    ]);
  });

  it('marks the steps before the one the server asks for as done and pressable, and the ones after as waiting for it', () => {
    const steps = stepsOf(story('approve-treatment'));
    expect(steps.map((s) => s.state)).toEqual(['done', 'todo', 'waiting', 'waiting', 'waiting', 'waiting', 'waiting']);
    expect(steps.filter((s) => s.enabled).map((s) => s.id)).toEqual(['story', 'treatment']);
    expect(steps[2]).toMatchObject({ id: 'beats', enabled: false, need: 'treatment' });
    expect(stepsOf(story('beats')).filter((s) => s.enabled).map((s) => s.id)).toEqual(['story', 'treatment', 'beats']);
  });
});
