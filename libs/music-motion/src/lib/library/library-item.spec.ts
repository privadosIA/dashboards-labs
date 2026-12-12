import type { LibraryItemDetail } from '@lab/animation-core';
import { builtinDetail, libraryProblems } from '../animation/library';
import { drawingKey, fileNames, filesOf, inputOf, kindOf, manifestOf, pictureOf, templateOf } from './library-item';

describe('the library item helpers', () => {
  it('knows the two kinds a route can name and nothing else', () => {
    expect(kindOf('character')).toBe('character');
    expect(kindOf('background')).toBe('background');
    for (const other of ['characters', '', null, undefined, 'part']) expect(kindOf(other)).toBeNull();
  });

  it('starts a new item from a template the library accepts once its name is its own', () => {
    for (const kind of ['character', 'background'] as const) {
      const t = templateOf(kind);
      const input = inputOf(kind, { manifest: t.manifest, ...Object.fromEntries(Object.values(t.files).map((text, i) => [drawingKey(i), text])) });
      expect(input, kind).not.toBeNull();
      expect(libraryProblems(kind, input!), kind).toEqual([]);
    }
  });

  it('names the drawing files a manifest names: each once, in order, none for a manifest that names none, null for a text that is not JSON', () => {
    expect(fileNames('character', '{"poses":{"idle":"a.svg","wave":"b.svg","jump":"a.svg"}}')).toEqual(['a.svg', 'b.svg']);
    expect(fileNames('background', '{"file":"sky.svg"}')).toEqual(['sky.svg']);
    expect(fileNames('character', '{"name":"x"}')).toEqual([]);
    expect(fileNames('character', '{"poses":[1]}')).toEqual([]);
    expect(fileNames('background', '{"file":3}')).toEqual([]);
    expect(fileNames('character', '{not json')).toBeNull();
    expect(fileNames('character', '[1,2]')).toBeNull();
  });

  it('builds what is sent from the model: the manifest and a text for each file, empty ones included so the server speaks', () => {
    const model = { manifest: '{"name":"fox","poses":{"idle":"idle.svg","wave":"wave.svg"}}', drawing0: '<svg/>' };
    expect(inputOf('character', model)).toEqual({ manifest: { name: 'fox', poses: { idle: 'idle.svg', wave: 'wave.svg' } }, files: { 'idle.svg': '<svg/>', 'wave.svg': '' } });
    expect(inputOf('character', { manifest: '{oops' })).toBeNull();
  });

  it('rebuilds the manifest of an item read back so that the program\'s own character round-trips', () => {
    // the program's character, read as the server reads it: pose → drawing, and no manifest
    const read = builtinDetail('character', 'bot') as LibraryItemDetail;
    const manifest = manifestOf('character', read);
    const files = filesOf('character', read);
    expect(manifest['poses']).toEqual({ idle: 'idle.svg', wave: 'wave.svg' });
    expect(Object.keys(files)).toEqual(['idle.svg', 'wave.svg']);
    // sent back as another name, the library takes it as it is
    const input = { manifest: { ...manifest, name: 'bot-copy' }, files };
    expect(libraryProblems('character', input)).toEqual([]);
    expect(manifest).toMatchObject({ name: 'bot', width: 200, height: 300, anchor: { x: 0.5, y: 1 }, default_pose: 'idle', default_expression: 'neutral', expressions: ['neutral', 'happy'] });
    // and the same for a background
    const back = builtinDetail('background', 'stage') as LibraryItemDetail;
    expect(libraryProblems('background', { manifest: { ...manifestOf('background', back), name: 'stage-copy' }, files: filesOf('background', back) })).toEqual([]);
  });

  it('draws a picture from a data address, never markup, and gives none for a text that is not an SVG', () => {
    const uri = pictureOf('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    expect(uri).toMatch(/^data:image\/svg\+xml;charset=utf-8,/);
    expect(uri).not.toContain('<');
    expect(pictureOf('hello')).toBeNull();
    expect(pictureOf('')).toBeNull();
  });
});
