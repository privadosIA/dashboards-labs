import type { Chop, Clip, Treatment } from '../port/model';
import { firstOpen, stepsOf } from './steps';

const chop = (pieces = 3): Chop => ({
  folder: 'f',
  seconds: 18,
  fps: 25,
  size: '1280x720',
  notes: [],
  silence: null,
  pieces: Array.from({ length: pieces }, (_, i) => ({ n: i + 1, start: i * 6, end: (i + 1) * 6, seconds: 6, frames: 150, outro: false, doubtful: false, lines: [] })),
});
const treatment = (over: Partial<Treatment> = {}): Treatment => ({
  logline: 'l',
  look: { palette: 'p' },
  arc: 'a',
  cast: [{ name: 'Evan', description: 'd', singer: true, reference: null, referenceSource: null, referenceModel: null, referencePrompt: null }],
  castApproved: false,
  by: 'director',
  approved: false,
  ...over,
});
const clip = (over: Partial<Clip> = {}): Clip => ({ chop: null, direction: { treatment: null, prompts: [] }, ...over });
const stateOf = (c: Clip, id: string) => stepsOf(c).find((s) => s.id === id);
const prompt = (n: number) => ({ n, imagePrompt: 'i', videoPrompt: 'v', camera: '', cast: [], singerOnCamera: false, continuityNote: '', by: 'director' });

describe('stepsOf', () => {
  it('only the chop can be done on a song that was not chopped, and the others say what they wait for', () => {
    const c = clip();
    expect(stateOf(c, 'chop')).toEqual({ id: 'chop', state: 'todo', enabled: true });
    expect(stateOf(c, 'treatment')).toEqual({ id: 'treatment', state: 'waiting', enabled: false, need: 'chop' });
    expect(stateOf(c, 'cast')).toEqual({ id: 'cast', state: 'waiting', enabled: false, need: 'treatment' });
    expect(stateOf(c, 'prompts')).toEqual({ id: 'prompts', state: 'waiting', enabled: false, need: 'chop' });
    expect(stateOf(c, 'project')).toMatchObject({ state: 'waiting', enabled: false, need: 'chop' });
    expect(stateOf(c, 'render')).toMatchObject({ state: 'waiting', enabled: false, need: 'chop' });
  });

  it('a chopped song opens the treatment only; the rest waits for it to be approved', () => {
    const c = clip({ chop: chop() });
    expect(stateOf(c, 'chop')).toEqual({ id: 'chop', state: 'done', enabled: true });
    expect(stateOf(c, 'treatment')).toEqual({ id: 'treatment', state: 'todo', enabled: true });
    expect(stateOf(c, 'cast')).toMatchObject({ enabled: false, need: 'treatment' });
    expect(stateOf(c, 'prompts')).toMatchObject({ enabled: false, need: 'approved' });
    expect(stateOf(c, 'project')).toMatchObject({ enabled: false, need: 'treatment' });
    expect(stateOf(c, 'render')).toMatchObject({ enabled: false, need: 'treatment' });
  });

  it('a treatment that is written and not approved still locks the cast, the prompts, the project and the render', () => {
    const c = clip({ chop: chop(), direction: { treatment: treatment(), prompts: [] } });
    for (const id of ['cast', 'prompts', 'project', 'render']) expect(stateOf(c, id)).toMatchObject({ enabled: false, need: 'approved' });
  });

  it('the approved treatment opens the cast, the prompts, the project and the render; the cast and the prompts do not block the project', () => {
    const c = clip({ chop: chop(), direction: { treatment: treatment({ approved: true }), prompts: [] } });
    expect(stateOf(c, 'treatment')).toEqual({ id: 'treatment', state: 'done', enabled: true });
    expect(stateOf(c, 'cast')).toEqual({ id: 'cast', state: 'optional', enabled: true });
    expect(stateOf(c, 'prompts')).toEqual({ id: 'prompts', state: 'todo', enabled: true });
    expect(stateOf(c, 'project')).toEqual({ id: 'project', state: 'todo', enabled: true });
    expect(stateOf(c, 'render')).toEqual({ id: 'render', state: 'todo', enabled: true });
  });

  it('the project is done once it was made in this visit', () => {
    const c = clip({ chop: chop(), direction: { treatment: treatment({ approved: true }), prompts: [] } });
    expect(stepsOf(c, true).find((s) => s.id === 'project')?.state).toBe('done');
  });

  it('the prompts wait for an approved treatment', () => {
    const c = clip({ chop: chop(), direction: { treatment: treatment(), prompts: [] } });
    expect(stateOf(c, 'treatment')?.state).toBe('todo');
    expect(stateOf(c, 'prompts')).toEqual({ id: 'prompts', state: 'waiting', enabled: false, need: 'approved' });
  });

  it('the prompts are done when every piece has them, and the cast when it is approved', () => {
    const all = clip({ chop: chop(2), direction: { treatment: treatment({ approved: true, castApproved: true }), prompts: [prompt(1), prompt(2)] } });
    expect(stateOf(all, 'treatment')?.state).toBe('done');
    expect(stateOf(all, 'prompts')?.state).toBe('done');
    expect(stateOf(all, 'cast')?.state).toBe('done');
    const some = clip({ chop: chop(3), direction: { treatment: treatment({ approved: true }), prompts: [prompt(1)] } });
    expect(stateOf(some, 'prompts')?.state).toBe('todo');
    expect(stateOf(some, 'cast')?.state).toBe('optional');
  });
});

describe('firstOpen', () => {
  it('opens where something is left, and at the project when the director is done', () => {
    expect(firstOpen(clip())).toBe('chop');
    expect(firstOpen(clip({ chop: chop() }))).toBe('treatment');
    expect(firstOpen(clip({ chop: chop(), direction: { treatment: treatment({ approved: true }), prompts: [] } }))).toBe('prompts');
    expect(firstOpen(clip({ chop: chop(1), direction: { treatment: treatment({ approved: true }), prompts: [prompt(1)] } }))).toBe('project');
  });
});
