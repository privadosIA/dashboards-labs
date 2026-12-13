import { formatSeconds, minutesOf } from './format';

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

describe('minutesOf', () => {
  it('is about a third of the song on the mix and a little more than the song with the voice separated, at least a minute each', () => {
    expect(minutesOf(70)).toEqual({ mix: 1, voice: 2 });
    expect(minutesOf(119)).toEqual({ mix: 1, voice: 3 });
    expect(minutesOf(600)).toEqual({ mix: 4, voice: 11 });
    expect(minutesOf(5)).toEqual({ mix: 1, voice: 1 });
  });
});
