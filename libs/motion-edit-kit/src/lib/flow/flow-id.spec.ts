import { flowId, randomSuffix } from './flow-id';

describe('flow ids', () => {
  it('has the time and a suffix of six letters and digits', () => {
    expect(flowId(1_700_000_000_000)).toMatch(/^flow-[a-z0-9]+-[a-z0-9]{6}$/);
    expect(flowId(36)).toMatch(/^flow-10-/);
  });

  it('differs between two made in the same millisecond', () => {
    const ids = new Set(Array.from({ length: 50 }, () => flowId(1)));
    expect(ids.size).toBe(50);
    expect(randomSuffix()).toHaveLength(6);
  });
});
