import type { Chop, Direction, GpuPlan, ProjectScenes } from '../../../port/model';
import { launchFacts, type FactsInput } from './launch-facts';

const PLAN: GpuPlan = {
  mode: 'phase',
  cards: ['1', '0'],
  animate: ['1'],
  reason: 'r',
  warnings: ['card 0 is busy'],
  gpu: '1,0',
  cardStates: [
    { index: 0, totalVramMb: 12000, freeVramMb: 100, busy: true },
    { index: 1, totalVramMb: 16000, freeVramMb: 15000, busy: false },
  ],
};
const opened: ProjectScenes = {
  yaml: 'y',
  scenes: [{ id: 'a', prompt: 'x' }, { id: 'b', prompt: 'x', dependsOn: 'a' }, { id: 'c', prompt: 'x', retouch: 'cast-luna.png' }],
  imageModel: 'models/krea.safetensors',
  animationEngine: 'ltx-2.3',
  animated: 3,
  lyricsIn: true,
};
const chop = { pieces: [{ n: 1, doubtful: false }, { n: 2, doubtful: true }, { n: 5, doubtful: true }] } as unknown as Chop;
const direction = (over: Partial<Direction> = {}): Direction => ({
  treatment: { approved: true, castApproved: true } as unknown as Direction['treatment'],
  prompts: [
    { n: 3, by: 'fallback', review: ['piece 3 shows Luna in a wide shot'] },
    { n: 6, by: 'director' },
  ] as unknown as Direction['prompts'],
  reviewPieces: [3],
  ...over,
});
const input = (over: Partial<FactsInput> = {}): FactsInput => ({
  project: 'clip',
  opened,
  made: null,
  gpuChoice: '',
  gpuValue: undefined,
  plan: PLAN,
  estimate: { seconds: 600, source: 'table', cachedPhases: 0 },
  estimating: false,
  estimateRefused: null,
  chop,
  direction: direction(),
  ...over,
});

describe('launchFacts', () => {
  it('reads what the project and the steps hold: counts, models, lyrics, sharing and the estimate', () => {
    const f = launchFacts(input());
    expect(f.counts).toEqual({ total: 3, own: 1, continuing: 1, redrawn: 1, animated: 3 });
    expect([f.imageModel, f.animationEngine, f.retouchModel, f.lyricsIn]).toEqual(['models/krea.safetensors', 'ltx-2.3', undefined, true]);
    expect(f.continuity).toEqual({ exact: false, read: 'cast-pictures' });
    expect(f.sharing).toEqual({ mode: 'phase', animates: [1], busy: [0] });
    expect(f.estimate).toEqual({ state: 'ready', seconds: 600, source: 'table', cachedPhases: 0 });
  });

  it('lists the faults of the Cut and Prompts with their first piece and the server\'s words', () => {
    const f = launchFacts(input());
    expect(f.checks.map((c) => [c.kind, c.step, c.count, c.piece])).toEqual([
      ['doubtful', 'chop', 2, 2],
      ['review', 'prompts', 1, 3],
      ['fallback', 'prompts', 1, 3],
      ['sharing', 'render', undefined, undefined],
    ]);
    expect(f.checks.find((c) => c.kind === 'review')?.message).toBe('piece 3 shows Luna in a wide shot');
  });

  it('leaves the sharing and its warnings out when the person chose the cards by hand, and says which', () => {
    const f = launchFacts(input({ gpuChoice: '1', gpuValue: '1' }));
    expect(f.cardsByHand).toEqual([1]);
    expect(f.sharing).toBeNull();
    expect(f.checks.some((c) => c.kind === 'sharing')).toBe(false);
    expect(launchFacts(input({ gpuChoice: 'all', gpuValue: '1,0' })).cardsByHand).toBe('all');
  });

  it('says no sharing when the server gave no plan, and no error', () => {
    const f = launchFacts(input({ plan: null }));
    expect(f.sharing).toBeNull();
    expect(f.checks.some((c) => c.kind === 'sharing')).toBe(false);
  });

  it('says pending, none, or a refusal for the estimate', () => {
    expect(launchFacts(input({ estimate: null, estimating: true })).estimate).toEqual({ state: 'pending' });
    expect(launchFacts(input({ estimate: null })).estimate).toEqual({ state: 'none' });
    const refused = launchFacts(input({ estimate: null, estimateRefused: 'config: bad' }));
    expect(refused.estimate).toEqual({ state: 'none' });
    expect(refused.checks.at(-1)).toMatchObject({ kind: 'estimate', message: 'config: bad' });
  });

  it('flags a treatment or a cast not approved, the cast only when the continuity needs it', () => {
    const open = direction({ treatment: { approved: false, castApproved: false } as unknown as Direction['treatment'] });
    const needs = launchFacts(input({ direction: open }));
    expect(needs.checks.map((c) => c.kind)).toContain('treatment');
    expect(needs.checks.map((c) => c.kind)).toContain('cast');
    const look = launchFacts(input({ direction: open, opened: { ...opened, scenes: [{ id: 'a', prompt: 'x' }] } }));
    expect(look.checks.map((c) => c.kind)).toContain('treatment');
    expect(look.checks.map((c) => c.kind)).not.toContain('cast');
  });

  it('has nothing to check for a clean project', () => {
    const clean = launchFacts(input({ plan: { ...PLAN, warnings: [] }, chop: { pieces: [{ n: 1, doubtful: false }] } as unknown as Chop, direction: direction({ reviewPieces: [], prompts: [] }) }));
    expect(clean.checks).toEqual([]);
  });
});
