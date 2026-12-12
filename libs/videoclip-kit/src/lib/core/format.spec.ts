import { formatSeconds } from './format';

describe('formatSeconds', () => {
  it('writes seconds under a minute with one decimal at most', () => {
    expect(formatSeconds(6.2)).toBe('6.2 s');
    expect(formatSeconds(4.079999999)).toBe('4.1 s');
    expect(formatSeconds(0)).toBe('0 s');
  });

  it('writes minutes and seconds from one minute', () => {
    expect(formatSeconds(65)).toBe('1:05');
    expect(formatSeconds(600)).toBe('10:00');
  });

  it('writes a dash for what is not a length', () => {
    expect(formatSeconds(Number.NaN)).toBe('–');
    expect(formatSeconds(-1)).toBe('–');
  });
});
