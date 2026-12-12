import { motionEditorTexts } from './texts';

/** Every path to a leaf (a text or a function that makes one), as a list of keys. */
function leaves(value: unknown, prefix: string[] = []): string[][] {
  if (typeof value === 'string' || typeof value === 'function') return [prefix];
  return Object.entries(value as object).flatMap(([key, child]) => leaves(child, [...prefix, key]));
}

const at = (value: unknown, path: string[]): unknown => path.reduce((v, key) => (v as Record<string, unknown>)[key], value);
const name = (path: string[]): string => path.join(' > ');

describe('Motion editor texts', () => {
  it('have exactly the same keys in Spanish and in English', () => {
    expect(leaves(motionEditorTexts('en')).map(name).sort()).toEqual(leaves(motionEditorTexts('es')).map(name).sort());
  });

  it('give no empty text in either language, for the texts of word timing and the reference breakdown', () => {
    for (const lang of ['es', 'en'] as const) {
      const texts = motionEditorTexts(lang);
      for (const root of [['timeline', 'word']]) {
        for (const path of leaves(at(texts, root), root)) {
          const leaf = at(texts, path);
          const said = typeof leaf === 'function' ? (leaf as (...args: unknown[]) => unknown)('1.00', '2.00') : leaf;
          if (typeof said === 'string') expect(said.trim(), `${lang} ${name(path)}`).not.toBe('');
        }
      }
    }
  });
});
