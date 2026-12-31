import { load } from 'js-yaml';

import { fieldOf, placePictures, sourceNameOf } from './place-inputs';

const yaml = 'project: gato\noutput:\n  mode: video\nscenes:\n  - id: scene-1\n    prompt: a grey cat\n';
const sceneOf = (text: string) => (load(text) as { scenes: Record<string, unknown>[] }).scenes[0];
const png = { type: 'image/png', name: 'x.png' };

describe('placing the pictures of an opened file', () => {
  it('knows the scene field of each role, and that some roles have none', () => {
    expect(fieldOf('init_image')).toBe('init_image');
    expect(fieldOf('first_frame')).toBe('image');
    expect(fieldOf('last_frame')).toBe('end_image');
    expect(fieldOf('reference')).toBeUndefined();
    expect(fieldOf('input_video')).toBeUndefined();
  });

  it('names the upload after the file the recipe recorded, with the extension of what is uploaded, or after the role', () => {
    expect(sourceNameOf({ role: 'init_image', name: 'input/my cat.JPG' }, png, 0)).toBe('my-cat.png');
    expect(sourceNameOf({ role: 'first_frame' }, { type: 'image/jpeg', name: 'a.jpeg' }, 1)).toBe('first_frame-2.jpg');
    expect(sourceNameOf({ role: 'last_frame', name: '...' }, { type: 'image/webp', name: 'a.webp' }, 0)).toBe('last_frame-1.webp');
  });

  it('writes each picture in the field of its role and keeps the rest of the scene', () => {
    const out = placePictures(yaml, [{ role: 'init_image', name: 'cat.png' }]);
    expect(out.changed).toBe(true);
    expect(out.unplaced).toEqual([]);
    expect(sceneOf(out.yaml)).toEqual({ id: 'scene-1', prompt: 'a grey cat', init_image: 'cat.png' });
    expect((load(out.yaml) as { project: string }).project).toBe('gato');
  });

  it('writes the first and the last frame together', () => {
    const out = placePictures(yaml, [{ role: 'last_frame', name: 'end.png' }, { role: 'first_frame', name: 'start.png' }]);
    expect(sceneOf(out.yaml)).toMatchObject({ image: 'start.png', end_image: 'end.png' });
    expect(out.unplaced).toEqual([]);
  });

  it('leaves out a last frame with no first one, a role with no field and a second picture for the same field', () => {
    const alone = placePictures(yaml, [{ role: 'last_frame', name: 'end.png' }]);
    expect(alone.changed).toBe(false);
    expect(alone.yaml).toBe(yaml);
    expect(alone.unplaced).toEqual([{ role: 'last_frame', name: 'end.png' }]);
    const mixed = placePictures(yaml, [{ role: 'init_image', name: 'a.png' }, { role: 'reference', name: 'r.png' }, { role: 'init_image', name: 'b.png' }]);
    expect(sceneOf(mixed.yaml)['init_image']).toBe('a.png');
    expect(mixed.unplaced.map((p) => p.name)).toEqual(['r.png', 'b.png']);
  });

  it('places nothing in a definition with no scene', () => {
    const out = placePictures('project: gato\nscenes: []\n', [{ role: 'init_image', name: 'a.png' }]);
    expect(out.changed).toBe(false);
    expect(out.unplaced).toHaveLength(1);
  });
});
