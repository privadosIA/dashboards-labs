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

  it('has the same card sharing texts in both languages and no memory figure in the cards help', () => {
    const en = textsFor('en').render;
    const es = textsFor('es').render;
    expect(Object.keys(en.gpuPlan).sort()).toEqual(Object.keys(es.gpuPlan).sort());
    expect(Object.keys(en.gpuPlan.mode).sort()).toEqual(Object.keys(es.gpuPlan.mode).sort());
    for (const t of [en, es]) {
      expect(t.gpuHint).not.toMatch(/\d\s*GB/);
      expect(t.gpuPlan.help).not.toMatch(/\d\s*GB/);
      expect(t.gpuPlan.time(1.34)).toContain('1.34');
    }
  });

  it('says the guard of a video with no characters in both languages, naming what it does show', () => {
    expect(textsFor('en').treatment.noCastGuard).toMatch(/no people.*places, objects, animals and abstract imagery/);
    expect(textsFor('es').treatment.noCastGuard).toMatch(/no tiene personas.*lugares, objetos, animales e imágenes abstractas/);
    for (const lang of ['en', 'es'] as const) {
      const t = textsFor(lang);
      expect(t.treatment.noCastHint.length).toBeGreaterThan(0);
      expect(t.project.continuityNoCast.length).toBeGreaterThan(0);
    }
  });

  it('says the launch summary in both languages, with the same counts and the same five continuity words', () => {
    for (const lang of ['en', 'es'] as const) {
      const l = textsFor(lang).render.launch;
      expect(Object.keys(l.continuityWord).sort()).toEqual(['cast', 'cast-pictures', 'continuous', 'keyframes', 'look']);
      expect(l.scenes({ total: 24, own: 15, continuing: 3, redrawn: 6, animated: 24 })).toContain('24');
      expect(l.check.review(3, 7)).toContain('7');
      expect(l.check.review(1, 7)).toContain('7');
      expect(l.sharing('x', '')).not.toContain('undefined');
    }
  });
});
