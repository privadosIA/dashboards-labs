import { textsFor } from './texts';

type Tree = { [key: string]: Tree | string | ((...a: never[]) => string) };

/** Every path of a tree of texts, with what each ends in: a text or a function that makes one. */
function paths(tree: Tree, prefix = ''): [string, string][] {
  return Object.entries(tree).flatMap(([k, v]) => (typeof v === 'object' ? paths(v, `${prefix}${k}.`) : [[`${prefix}${k}`, typeof v] as [string, string]]));
}

describe('the texts of the story screens', () => {
  it('have the same keys in Spanish and English', () => {
    expect(paths(textsFor('es') as unknown as Tree)).toEqual(paths(textsFor('en') as unknown as Tree));
  });

  it('have no empty text and no function that answers an empty one', () => {
    for (const lang of ['es', 'en'] as const) {
      const t = textsFor(lang) as unknown as Tree;
      /** What a function of the texts takes: most take a word and a number, the label of a model takes the option itself. */
      const argsOf = (path: string): unknown[] => (path === 'writerPick.label' ? [{ provider: 'p', name: 'P', model: 'm', remote: false, isDefault: false }] : ['x', 1]);
      const read = (node: Tree, path = ''): void => {
        for (const [k, v] of Object.entries(node)) {
          if (typeof v === 'string') expect(v.trim()).not.toBe('');
          else if (typeof v === 'function') expect((v as (...a: unknown[]) => string)(...argsOf(`${path}${k}`)).trim()).not.toBe('');
          else read(v, `${path}${k}.`);
        }
      };
      read(t);
    }
  });

  it('say the same thing in neither language: the Spanish is not the English copied', () => {
    const en = textsFor('en');
    const es = textsFor('es');
    expect(es.title).not.toBe(en.title);
    expect(es.steps.treatment).not.toBe(en.steps.treatment);
  });
});
