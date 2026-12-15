import { describe, expect, it } from 'vitest';

import { toDirection, toChop, toScenes, type RawDirection, type RawManifest, type RawPiece } from './server.mapping';

const piece = (over: Partial<RawPiece>): RawPiece => ({ n: 1, start: 0, end: 6, seconds: 6, frames: 150, ...over });
const chopOf = (pieces: RawPiece[]) => toChop({ seconds: 12, fps: 25, size: '1280x720', pieces } as RawManifest, 'out/chop/x_v1').pieces.map((p) => p.doubtful);

describe('the badge of a doubtful piece', () => {
  it('stays while a line is still not as written', () => {
    expect(chopOf([piece({ doubtful: true, lines: [{ text: 'a', start: 0, end: 1, heard: 'squeezed' }] })])).toEqual([true]);
  });

  it('goes when every line is heard or corrected, even if the server left the flag on', () => {
    expect(
      chopOf([
        piece({ doubtful: true, lines: [{ text: 'a', start: 0, end: 4, heard: 'yes' }] }),
        piece({ n: 2, doubtful: true, lines: [{ text: 'b', start: 6, end: 7, heard: 'yes', edited: true }] }),
        piece({ n: 3, doubtful: true, lines: [{ text: 'c', start: 8, end: 9, heard: 'doubtful', edited: true }] }),
      ]),
    ).toEqual([false, false, false]);
  });

  it('is never set when the server does not say so', () => {
    expect(chopOf([piece({ lines: [{ text: 'a', start: 0, end: 1, heard: 'missing' }] })])).toEqual([false]);
  });
});

describe('the model and the text of a drawn member', () => {
  const direction = (cast: unknown[]) => toDirection({ folder: 'f', direction: { treatment: { logline: 'l', look: {}, arc: 'a', cast, by: 'user', approved: false }, pieces: [] } } as unknown as RawDirection).treatment?.cast;

  it('reads reference_model and reference_prompt, and gives null to what the server does not say', () => {
    expect(direction([{ name: 'Pulpo', description: 'd', reference: 'x.png', reference_source: 'generated', reference_model: 'ideogram-4.6-q4', reference_prompt: 'an octopus' }, { name: 'Ana', description: 'd' }])).toEqual([
      { name: 'Pulpo', description: 'd', singer: false, reference: 'x.png', referenceSource: 'generated', referenceModel: 'ideogram-4.6-q4', referencePrompt: 'an octopus' },
      { name: 'Ana', description: 'd', singer: false, reference: null, referenceSource: null, referenceModel: null, referencePrompt: null },
    ]);
  });

  it('takes an empty model or text as none (the person\'s own picture has no model)', () => {
    expect(direction([{ name: 'Ana', description: 'd', reference: 'x.png', reference_source: 'own', reference_model: '', reference_prompt: '' }])?.[0]).toMatchObject({ referenceModel: null, referencePrompt: null });
  });
});

describe('what a project says of how it is made', () => {
  const scenes = [
    { id: 'p001a', prompt: 'x', animate: true },
    { id: 'p001b', prompt: 'x', animate: true, depends_on: 'p001a' },
    { id: 'p002a', prompt: 'x', animate: false },
  ];

  it('reads the image model, the animation engine and the subtitles of a project with no retouch (as the 180 gave one)', () => {
    const out = toScenes({
      yaml: 'y',
      parsed: {
        defaults: { model_set: { diffusion_model: 'models/intorealismKrea2_v40.safetensors' }, animate: { engine: 'ltx-2.3' } },
        subtitles: { file: 'lyrics.ass' },
        scenes,
      },
    });
    expect(out).toMatchObject({ imageModel: 'models/intorealismKrea2_v40.safetensors', animationEngine: 'ltx-2.3', animated: 2, lyricsIn: true });
    expect(out.retouchModel).toBeUndefined();
    expect(out.ideogram).toBeUndefined();
  });

  it('reads the model that retouches, and Ideogram', () => {
    const out = toScenes({ yaml: 'y', parsed: { defaults: { retouch: { model_set: { diffusion_model: 'models/ideogram_4.6-Q4_K_M.gguf', ideogram: true } } }, scenes } });
    expect(out.retouchModel).toBe('models/ideogram_4.6-Q4_K_M.gguf');
    expect(out.ideogram).toBe(true);
  });

  it('leaves out what a bare project does not say', () => {
    const out = toScenes({ yaml: 'y', parsed: { scenes: [{ id: 'a', prompt: 'x' }], subtitles: {}, defaults: { animate: { engine: '' } } } });
    expect(out).toEqual({ yaml: 'y', scenes: [{ id: 'a', prompt: 'x' }] });
  });
});
