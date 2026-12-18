import { MAX_CLIP_BYTES, bodyOf, canSend, emptyForm, idFrom, sizeOf } from './voices-library';

const clip = (size = 10) => new File([new Uint8Array(size)], 'marta.wav', { type: 'audio/wav' });
const ready = () => ({ ...emptyForm(), id: 'marta', name: 'Marta', language: 'es', consent: true });

describe('the library of reference voices: what a voice needs', () => {
  it('makes an id from a name: without accents, in lowercase, with "-" and at most 64', () => {
    expect(idFrom('Marta López')).toBe('marta-lopez');
    expect(idFrom('  ¡Hola, Teo! ')).toBe('hola-teo');
    expect(idFrom('???')).toBe('');
    expect(idFrom('a'.repeat(80)).length).toBe(64);
  });

  it('can be sent only with a clip, an id the server accepts, a name, a language and the consent', () => {
    expect(canSend(ready(), clip())).toBe(true);
    expect(canSend(ready(), null)).toBe(false);
    expect(canSend({ ...ready(), consent: false }, clip())).toBe(false);
    expect(canSend({ ...ready(), id: 'Bad Id' }, clip())).toBe(false);
    expect(canSend({ ...ready(), name: ' ' }, clip())).toBe(false);
    expect(canSend({ ...ready(), language: '' }, clip())).toBe(false);
  });

  it('starts with the consent unchecked', () => {
    expect(emptyForm().consent).toBe(false);
  });

  it('sends the clip and the fields as text, the transcript only when written and the consent as true', () => {
    const body = bodyOf({ ...ready(), transcript: '  Hola.  ' }, clip());
    expect([...body.keys()].sort()).toEqual(['clip', 'consent', 'engine', 'language', 'name', 'transcript']);
    expect(body.get('consent')).toBe('true');
    expect(body.get('transcript')).toBe('Hola.');
    expect([...bodyOf(ready(), clip()).keys()]).not.toContain('transcript');
  });

  it('writes sizes as words and knows the limit of the server', () => {
    expect(sizeOf(500)).toBe('500 B');
    expect(sizeOf(3.2 * 1024 * 1024)).toBe('3.2 MB');
    expect(MAX_CLIP_BYTES).toBe(32 * 1024 * 1024);
  });
});
