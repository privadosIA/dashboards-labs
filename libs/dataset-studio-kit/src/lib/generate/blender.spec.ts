import { blenderNames, usedDescriptions } from './blender';

const raw = (...texts: string[]): string => JSON.stringify(texts.map((t, i) => [`s0${i + 1}`, `T${i + 1}`, '', t]));

describe('blenderNames', () => {
  it('lists the files the Blender lines name, in order and once each', () => {
    expect(blenderNames(raw('Blender: a.scene.json\ntitle', 'plain', 'Blender: b.scene.json\ntitle', 'Blender: a.scene.json\nagain'))).toEqual(['a.scene.json', 'b.scene.json']);
  });

  it('names none for a text that is not a list of tuples', () => {
    expect(blenderNames('not json')).toEqual([]);
    expect(blenderNames('{"a":1}')).toEqual([]);
    expect(blenderNames(JSON.stringify([['only', 'three', '']]))).toEqual([]);
  });
});

describe('usedDescriptions', () => {
  const all = { 'a.scene.json': { version: 1 }, 'b.scene.json': { version: 1 }, 'z.scene.json': { version: 1 } };

  it('keeps only the descriptions a line still names', () => {
    expect(Object.keys(usedDescriptions(raw('Blender: a.scene.json\nx', 'plain'), all))).toEqual(['a.scene.json']);
  });

  it('drops the description of an entry whose line was deleted', () => {
    expect(usedDescriptions(raw('x', 'y'), all)).toEqual({});
  });

  it('does not invent a description for a line whose file the writer never answered', () => {
    expect(usedDescriptions(raw('Blender: nope.scene.json\nx'), all)).toEqual({});
  });
});
