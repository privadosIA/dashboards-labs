import { load } from 'js-yaml';

import { setYamlPath } from './yaml';

describe('setYamlPath', () => {
  it('writes the engine and keeps what the project says', () => {
    const out = load(setYamlPath('project: mar\ndefaults:\n  animate:\n    steps: 20\nscenes:\n  - id: a\n', 'defaults.animate.engine', 'minimax-h3')) as Record<string, any>;
    expect(out['defaults'].animate).toEqual({ steps: 20, engine: 'minimax-h3' });
    expect(out['project']).toBe('mar');
    expect(out['scenes']).toEqual([{ id: 'a' }]);
  });

  it('makes the path when the project has none, from an empty text too', () => {
    expect(load(setYamlPath('project: mar\n', 'defaults.animate.engine', 'ltx-2.3'))).toEqual({ project: 'mar', defaults: { animate: { engine: 'ltx-2.3' } } });
    expect(load(setYamlPath('', 'defaults.animate.engine', 'ltx-2.3'))).toEqual({ defaults: { animate: { engine: 'ltx-2.3' } } });
  });

  it('refuses a project that is not a mapping', () => {
    expect(() => setYamlPath('- a\n- b\n', 'defaults.animate.engine', 'x')).toThrow('not a mapping');
  });
});
