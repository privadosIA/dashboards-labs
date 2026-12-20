import { cost, count, dayAgo, noPrice, percent, time, usd } from './usage-format';

describe('usage format', () => {
  it('writes money with the digits its size needs', () => {
    expect(usd(0)).toMatch(/^0[,.]?\s?US\$|^\$0|0\s?US\$/);
    expect(usd(0.0421)).toContain('0,0421');
    expect(usd(12.5)).toContain('12,50');
  });

  it('says "No price" for a cost the server does not have, and money for a free one', () => {
    expect(cost(null)).toBe(noPrice());
    expect(cost(undefined)).toBe(noPrice());
    expect(noPrice()).toBe('Sin precio');
    expect(cost(0)).toBe(usd(0));
    expect(cost(0)).not.toBe(noPrice());
    expect(cost(1.2)).toBe(usd(1.2));
  });

  it('writes counts, times and percentages in the language of the page', () => {
    expect(count(12345)).toBe('12.345');
    expect(time(2500)).toBe('2,5 s');
    expect(time(125_000)).toBe('2 min 05 s');
    expect(percent(41.25)).toBe('41,3 %');
  });

  it('counts days back in the local calendar', () => {
    expect(dayAgo(0, new Date(2026, 11, 12))).toBe('2026-12-12');
    expect(dayAgo(6, new Date(2026, 11, 12))).toBe('2026-12-06');
    expect(dayAgo(13, new Date(2026, 11, 5))).toBe('2026-11-22');
  });
});
