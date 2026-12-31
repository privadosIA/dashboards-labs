import { recipeFields } from './recipe-fields';

describe('recipeFields', () => {
  it('lists the engine and the model, then the primitive settings', () => {
    const fields = recipeFields({ engine: 'comfy-sd', model: 'sd15', settings: { seed: 12345, steps: 28, cfg: 6, loras: [1], nested: { a: 1 } } });
    expect(fields.map((f) => [f.key, f.value])).toEqual([
      ['engine', 'comfy-sd'],
      ['model', 'sd15'],
      ['seed', '12345'],
      ['steps', '28'],
      ['cfg', '6'],
    ]);
  });

  it('gives an empty list for no recipe, an odd one or empty values', () => {
    expect(recipeFields(undefined)).toEqual([]);
    expect(recipeFields({ engine: '', settings: [1, 2] })).toEqual([]);
  });

  it('keeps the name of a setting it does not know', () => {
    expect(recipeFields({ settings: { sampler_name: 'euler' } })).toEqual([{ key: 'sampler_name', label: 'sampler_name', value: 'euler' }]);
  });
});
