import { busyTexts } from './texts';

describe('the texts of the busy layer', () => {
  it('have the same keys in Spanish and English, all with words', () => {
    const [es, en] = [busyTexts('es'), busyTexts('en')];
    expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort());
    for (const t of [es, en]) {
      for (const [key, value] of Object.entries(t)) {
        const text = typeof value === 'function' ? value(3, 8) : value;
        expect(text, key).toMatch(/\S/);
      }
    }
  });

  it('names Cancel and Stop waiting differently, in both languages', () => {
    for (const lang of ['es', 'en'] as const) {
      const t = busyTexts(lang);
      expect(t.cancel).not.toBe(t.stopWaiting);
    }
  });

  it('says the progress in each language', () => {
    expect(busyTexts('en').progress(3, 8)).toBe('3 of 8');
    expect(busyTexts('es').progress(3, 8)).toBe('3 de 8');
  });
});
