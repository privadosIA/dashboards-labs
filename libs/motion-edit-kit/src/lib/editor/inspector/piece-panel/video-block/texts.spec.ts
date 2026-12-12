import { videoTextsFor } from './texts';

/** Every path to a leaf (a text or a function that makes one), as a list of keys. */
function leaves(value: unknown, prefix: string[] = []): string[][] {
  if (typeof value === 'string' || typeof value === 'function') return [prefix];
  return Object.entries(value as object).flatMap(([key, child]) => leaves(child, [...prefix, key]));
}
const at = (value: unknown, path: string[]): unknown => path.reduce((v, key) => (v as Record<string, unknown>)[key], value);

describe('the texts of the Video block', () => {
  it('have exactly the same keys in Spanish and in English', () => {
    expect(leaves(videoTextsFor('en')).map((p) => p.join(' > ')).sort()).toEqual(leaves(videoTextsFor('es')).map((p) => p.join(' > ')).sort());
  });

  it('say something in both languages, and the texts that take a value use it', () => {
    for (const lang of ['es', 'en'] as const) {
      const texts = videoTextsFor(lang);
      for (const path of leaves(texts)) {
        const leaf = at(texts, path);
        const said = typeof leaf === 'function' ? (leaf as (...args: unknown[]) => unknown)('VALUE', 3, 4) : leaf;
        expect(String(said).trim(), `${lang} ${path.join(' > ')}`).not.toBe('');
      }
      expect(texts.maker.done('a.mp4')).toContain('a.mp4');
      expect(texts.hides('sunburst')).toContain('sunburst');
      expect(texts.list.playedBy('p2')).toContain('p2');
    }
  });
});
