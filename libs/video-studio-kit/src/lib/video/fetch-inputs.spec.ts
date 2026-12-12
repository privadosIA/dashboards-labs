import { loadInputs } from './fetch-inputs';
import type { GenerationInput } from './model';

const respond = (body: BodyInit, ok = true): Response => ({ ok, status: ok ? 200 : 404, blob: async () => new Blob([body as string]), json: async () => JSON.parse(body as string) }) as unknown as Response;

describe('loadInputs', () => {
  it('reads a 3D scene back as the description it holds', async () => {
    const inputs: GenerationInput[] = [{ kind: 'scene', name: 's01.scene.json', url: 'http://server/s01.scene.json' }];
    const fetched: string[] = [];
    const loaded = await loadInputs(inputs, (u) => `${u}?ticket=t`, (async (url: string) => (fetched.push(url), respond('{"version":1}'))) as unknown as typeof fetch);
    expect(loaded.scene).toEqual({ version: 1 });
    expect(loaded.startImage).toBeNull();
    expect(fetched).toEqual(['http://server/s01.scene.json?ticket=t']);
  });

  it('has no scene for a generation made of pictures', async () => {
    const inputs: GenerationInput[] = [{ kind: 'reference_image', name: 'r.png', url: 'u' }];
    const loaded = await loadInputs(inputs, (u) => u, (async () => respond('x')) as unknown as typeof fetch);
    expect(loaded.scene).toBeNull();
    expect(loaded.references.images.map((f) => f.name)).toEqual(['r.png']);
  });

  it('rejects when one of the files cannot be read', async () => {
    const inputs: GenerationInput[] = [{ kind: 'scene', name: 's.scene.json', url: 'u' }];
    await expect(loadInputs(inputs, (u) => u, (async () => respond('', false)) as unknown as typeof fetch)).rejects.toThrow('s.scene.json: 404');
  });
});
