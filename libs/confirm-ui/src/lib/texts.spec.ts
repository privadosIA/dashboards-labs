import { confirmTexts } from './texts';

describe('the standard words of the confirmation', () => {
  it('have the same keys in Spanish and English, all with words', () => {
    const [es, en] = [confirmTexts('es'), confirmTexts('en')];
    expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort());
    for (const t of [es, en]) {
      for (const [key, value] of Object.entries(t)) expect(typeof value === 'function' ? value('x') : value, key).toMatch(/\S/);
    }
  });

  it('say what the button does and ask the question naming the thing', () => {
    expect(confirmTexts('en').deleteQuestion('Warm ballad')).toBe('Are you sure you want to delete “Warm ballad”?');
    expect(confirmTexts('es').deleteQuestion('Balada')).toBe('¿Seguro que quieres borrar «Balada»?');
    expect(confirmTexts('en').deleteAction('project')).toBe('Delete project');
    expect(confirmTexts('es').deleteAction('proyecto')).toBe('Borrar proyecto');
  });
});
