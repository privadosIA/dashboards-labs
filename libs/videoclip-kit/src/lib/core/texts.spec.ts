import { STEPS, textsFor } from './texts';

describe('texts', () => {
  it('names every step in both languages', () => {
    for (const lang of ['en', 'es'] as const) {
      const texts = textsFor(lang);
      for (const step of STEPS) expect(texts.steps[step].length).toBeGreaterThan(0);
      expect(texts.title.length).toBeGreaterThan(0);
      expect(texts.song('p', 't', 0).length).toBeGreaterThan(0);
    }
  });

  it('has exactly the same step keys in Spanish and in English', () => {
    expect(Object.keys(textsFor('en').steps).sort()).toEqual(Object.keys(textsFor('es').steps).sort());
  });

  it('says in both languages what the refresh of Continuous costs and that it does not stop the drift', () => {
    expect(textsFor('en').project.continuousNote).toMatch(/extra editing-model picture.*12 %.*does not stop it/s);
    expect(textsFor('es').project.continuousNote).toMatch(/imagen más del modelo de edición.*12 %.*no la detiene/s);
  });

  it('counts the versions from 1 for the person', () => {
    expect(textsFor('en').song('rain', 'a', 0)).toContain('version 1');
    expect(textsFor('es').song('rain', 'a', 2)).toContain('versión 3');
  });
});
