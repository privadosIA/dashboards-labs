import { checksOf, type CheckFacts } from './checks';

const fine: CheckFacts = { doubtful: [], review: [], fallback: [], treatmentPending: false, castPending: false, sharingWarnings: [], estimateRefused: null };

describe('checksOf', () => {
  it('has nothing to check when nothing is wrong', () => {
    expect(checksOf(fine)).toEqual([]);
  });

  it('lists the pieces of the Cut that are doubtful and the pieces to look at in Prompts, each with its step and its first piece', () => {
    const out = checksOf({ ...fine, doubtful: [4, 9], review: [7, 12, 14], reviewSample: 'piece 7 shows Luna in a wide shot' });
    expect(out).toEqual([
      { kind: 'doubtful', step: 'chop', count: 2, piece: 4 },
      { kind: 'review', step: 'prompts', count: 3, piece: 7, message: 'piece 7 shows Luna in a wide shot' },
    ]);
  });

  it('says the fallback, the treatment and the cast, in the order of the steps', () => {
    const out = checksOf({ ...fine, fallback: [3], treatmentPending: true, castPending: true, doubtful: [1] });
    expect(out.map((c) => c.kind)).toEqual(['doubtful', 'treatment', 'cast', 'fallback']);
    expect(out.map((c) => c.step)).toEqual(['chop', 'treatment', 'cast', 'prompts']);
  });

  it('keeps the sharing warnings and the refused estimate in the Render step, with the server\'s words', () => {
    const out = checksOf({ ...fine, sharingWarnings: ['card 1 is busy'], estimateRefused: 'config: scene "a": no prompt' });
    expect(out).toEqual([
      { kind: 'sharing', step: 'render', message: 'card 1 is busy' },
      { kind: 'estimate', step: 'render', message: 'config: scene "a": no prompt' },
    ]);
  });
});
