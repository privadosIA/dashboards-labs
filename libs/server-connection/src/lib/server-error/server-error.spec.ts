import { codeWords, saysWhole } from './code-words';
import { rememberLack } from './lack';
import { TestBed } from '@angular/core/testing';

import { runStateWords } from '../run-state';
import { ServerError, type ServerErrorKind } from './server-error';

async function show(inputs: { detail?: string | string[]; what?: ServerErrorKind; code?: string; values?: Record<string, unknown>; lang?: 'es' | 'en' }) {
  const fixture = TestBed.createComponent(ServerError);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  return { lead: el.querySelector('.lead')?.textContent ?? '', lines: [...el.querySelectorAll('.detail')].map((d) => d.textContent) };
}

describe('ServerError', () => {
  it('puts our sentence in front of the server one when there is no code', async () => {
    expect(await show({ detail: 'sd: exit status 1', lang: 'es' })).toEqual({ lead: 'La ejecución ha fallado. Detalle del servidor:', lines: ['sd: exit status 1'] });
    expect(await show({ detail: 'boom', what: 'generation', lang: 'en' })).toEqual({ lead: 'The generation failed. Server detail:', lines: ['boom'] });
  });

  it('says a code it knows from the code and its figures, without the server sentence', async () => {
    const said = await show({ detail: 'it needs 11.5', code: 'memory', values: { needed_mb: 11776, free_mb: 2048 }, lang: 'es' });
    expect(said.lead).toContain('necesita 11,5 GB libres y ahora hay 2,0 GB');
    expect(said.lines).toEqual([]);
  });

  it('keeps the server sentence under a missing program, which it names', async () => {
    const said = await show({ detail: 'required binary "piper" not found', code: 'not_installed', lang: 'en' });
    expect(said.lead).toBe('A program or a model it needs is not installed. Server detail:');
    expect(said.lines).toEqual(['required binary "piper" not found']);
  });

  it('treats a code it does not know as no code', async () => {
    expect((await show({ detail: 'x', code: 'something_new', lang: 'es' })).lead).toBe('La ejecución ha fallado. Detalle del servidor:');
  });

  it('only labels the server sentence where the screen already said what failed', async () => {
    expect(await show({ detail: 'x', what: 'detail', lang: 'es' })).toEqual({ lead: 'Detalle del servidor:', lines: ['x'] });
  });

  it('gives one lead for several warnings, and no detail label when the server said nothing', async () => {
    expect(await show({ detail: ['a', 'b'], what: 'warning', lang: 'es' })).toEqual({ lead: 'La ejecución ha dado avisos. Detalle del servidor:', lines: ['a', 'b'] });
    expect(await show({ detail: '', lang: 'es' })).toEqual({ lead: 'La ejecución ha fallado.', lines: [] });
  });
});

describe('runStateWords', () => {
  it('says the state of a run in the language, and an unknown one as it came', () => {
    expect([runStateWords('failed', 'es'), runStateWords('running', 'es'), runStateWords('failed', 'en'), runStateWords('paused', 'es')]).toEqual(['fallida', 'en marcha', 'failed', 'paused']);
  });
});

describe('the codes of a run’s warnings', () => {
  it('says each with its figures, and leaves to the server one it has no figure for', () => {
    expect(codeWords('clip_without_sound', { clip: 'a.mp4' }, 'es')).toBe('El clip a.mp4 no tiene sonido.');
    expect(codeWords('lipsync_frames_without_face', { frames: 3, of: 40 }, 'en')).toBe('No face was found in 3 of 40 frames.');
    expect(codeWords('low_memory', {}, 'es')).toBeNull();
    expect(codeWords('disk_full', undefined, 'es')).toContain('disco');
  });
});

describe('the warnings about the cards and the song', () => {
  it('says the plan of the cards by its reason, and leaves to the server one it does not know', () => {
    expect(codeWords('gpu_plan', { mode: 'phase', reason: 'split_by_phase' }, 'es')).toBe('Las tarjetas se reparten el trabajo: unas hacen los vídeos y otras solo las imágenes.');
    expect(codeWords('gpu_plan', { mode: 'single', reason: 'only_card' }, 'en')).toBe('Only one card can take the work.');
    expect(codeWords('gpu_plan', { mode: 'scene', reason: 'something_new' }, 'es')).toBeNull();
    expect(codeWords('gpu_plan', { mode: 'scene', detail: 'card 1 takes no job' }, 'es')).toBe('Un aviso sobre el reparto entre las tarjetas.');
    expect(saysWhole('gpu_plan', { mode: 'scene', detail: 'card 1 takes no job' })).toBe(false);
  });

  it('says a scene that keeps a fixed tempo, with the seconds to one decimal', () => {
    expect(codeWords('fixed_tempo', { start_seconds: 125.33333, song_seconds: 120 }, 'es')).toBe('Una escena empieza en el segundo 125,3 y la canción dura 120 s: se queda con un tempo fijo.');
    expect(codeWords('fixed_tempo', { detail: 'open song.wav: no such file' }, 'en')).toBe('The song cannot be read: the scene keeps a fixed tempo.');
    expect(codeWords('fixed_tempo', {}, 'en')).toBeNull();
  });
});

describe('what is missing or cannot be used', () => {
  it('names it, with the command that installs it, and then needs nothing of the server', async () => {
    const values = { name: 'qwen3:8b', kind: 'model', command: 'ollama pull qwen3:8b' };
    const said = await show({ detail: 'the model is not installed: run ollama pull qwen3:8b', code: 'not_installed', values, lang: 'es' });
    expect(said).toEqual({ lead: 'Falta instalar el modelo «qwen3:8b». En el equipo del servidor se instala con: ollama pull qwen3:8b', lines: [] });
  });

  it('keeps the server sentence under a name with no command', async () => {
    const said = await show({ detail: 'add it in Models', code: 'not_installed', values: { name: 'shapes', kind: 'model' }, lang: 'en' });
    expect(said).toEqual({ lead: 'The model "shapes" is not installed. Server detail:', lines: ['add it in Models'] });
  });

  it('says why an engine cannot be used, and keeps the server sentence for a why it does not know', async () => {
    expect(codeWords('engine_unavailable', { engine: 'painter', reason: 'not_running' }, 'es')).toBe('«painter» no se puede usar: su servicio está parado.');
    expect(saysWhole('engine_unavailable', { engine: 'painter', reason: 'not_running' })).toBe(true);
    expect(codeWords('engine_unavailable', { engine: 'shapes', reason: 'something_new' }, 'en')).toBe('"shapes" cannot be used right now.');
    expect(saysWhole('engine_unavailable', { engine: 'shapes', reason: 'something_new' })).toBe(false);
    expect(codeWords('engine_unavailable', {}, 'es')).toBeNull();
  });

  it('says a refusal from the code its sentence came with, on a screen that kept the sentence alone', async () => {
    const message = 'sd needs about 11.5 GiB free';
    expect(rememberLack({ message, reason: 'memory', values: { needed_mb: 11776, free_mb: 2048 } })?.code).toBe('memory');
    const said = await show({ detail: message, what: 'request', lang: 'es' });
    expect(said.lead).toContain('necesita 11,5 GB libres');
    expect(said.lines).toEqual([]);
    expect(rememberLack({ message: 'another is running', reason: 'film_busy' })).toBeNull();
  });
});
