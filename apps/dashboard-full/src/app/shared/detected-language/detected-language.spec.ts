import { detectedLanguage } from './detected-language';

const LANGS = [
  { value: 'es', label: 'Español' },
  { value: 'en', label: 'English' },
];
const heard = (over: object = {}) => ({ language: 'es', language_detected: true, ...over });

describe('detectedLanguage', () => {
  it('is null when the language was given, whatever else the answer says', () => {
    expect(detectedLanguage({ language: 'es', language_detected: false }, LANGS)).toBeNull();
    expect(detectedLanguage({ language: 'es', language_detected: false, language_confidence: 0.2 }, LANGS)).toBeNull();
    expect(detectedLanguage({ language: '', language_detected: true }, LANGS)).toBeNull();
  });

  it('puts the confidence in three levels: 0.85 and more high, 0.6 to under 0.85 medium, under 0.6 low', () => {
    const level = (c: number) => detectedLanguage(heard({ language_confidence: c }), LANGS)?.level;
    expect([level(0.999), level(0.85)]).toEqual(['high', 'high']);
    expect([level(0.849), level(0.6)]).toEqual(['medium', 'medium']);
    expect([level(0.599), level(0.42), level(0)]).toEqual(['low', 'low', 'low']);
  });

  it('is clear with a confidence from 0.6 and no candidates, and then offers nothing to choose', () => {
    expect(detectedLanguage(heard({ language_confidence: 0.999 }), LANGS)).toEqual({ language: 'es', name: 'Español', level: 'high', unclear: false, candidates: [] });
    expect(detectedLanguage(heard({ language_confidence: 0.6 }), LANGS)?.unclear).toBe(false);
  });

  it('is unclear under 0.6 and offers the detected language alone as the best guess', () => {
    expect(detectedLanguage(heard({ language_confidence: 0.42 }), LANGS)).toEqual({ language: 'es', name: 'Español', level: 'low', unclear: true, candidates: [{ language: 'es', name: 'Español' }] });
  });

  it('is unclear with candidates, whatever the confidence, and lists them with their share as a percentage in the order sent', () => {
    const d = detectedLanguage(heard({ language_confidence: 0.9, language_candidates: [{ language: 'es', share: 0.682 }, { language: 'en', share: 0.318 }] }), LANGS);
    expect(d?.unclear).toBe(true);
    expect(d?.level).toBe('high');
    expect(d?.candidates).toEqual([{ language: 'es', name: 'Español', percent: 68 }, { language: 'en', name: 'English', percent: 32 }]);
  });

  it('with no confidence from the server (an older one) says the language with level unknown and is not unclear', () => {
    expect(detectedLanguage(heard(), LANGS)).toEqual({ language: 'es', name: 'Español', level: 'unknown', unclear: false, candidates: [] });
  });

  it('keeps the code as the name of a language that is not in the list', () => {
    const d = detectedLanguage({ language: 'sv', language_detected: true, language_confidence: 0.5, language_candidates: [{ language: 'sv', share: 0.5 }, { language: 'da', share: 0.5 }] }, LANGS);
    expect(d?.name).toBe('sv');
    expect(d?.candidates.map((c) => c.name)).toEqual(['sv', 'da']);
  });
});
