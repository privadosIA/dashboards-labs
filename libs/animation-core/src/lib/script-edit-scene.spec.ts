import { CATALOG } from '../testing/catalog';
import { layerProblems, pageParts } from './layers';
import { FEATURE_BLENDER_MOTION, isSceneEmpty, isScenePiece, type Script, type ScriptPiece } from './model';
import { addExtra, addLine, clearAnimate, covers, partsOf, removeExtra, setHit, setKeyframes, setMode, setParams, setPart, setPieceDesign, setScene, setStage, splitPiece } from './script-edit';

const part = (id: string, start: number, end: number, extra: Partial<ScriptPiece> = {}): ScriptPiece => ({ id, start, end, part: 'toggle', params: { label: 'allow', on: true }, ...extra });
const DESCRIPTION = { version: 1, camera: { lens: 50 } };
const scene = (id: string, start: number, end: number, extra: Partial<ScriptPiece> = {}): ScriptPiece => ({ id, start, end, blender: { description: DESCRIPTION }, ...extra });
const script = (): Script => ({ version: 1, pieces: [part('p1', 0, 10), scene('p2', 10, 30, { section: 'chorus', transition_seconds: 0.5 }), part('p3', 30, 48)] });

describe('a 3D piece in the model', () => {
  it('is told from a piece of a part, and one with no description yet is told from one that has it', () => {
    expect(isScenePiece(part('a', 0, 1))).toBe(false);
    expect(isScenePiece(scene('b', 0, 1))).toBe(true);
    expect(isScenePiece(undefined)).toBe(false);
    expect(isSceneEmpty({ blender: { description: {} } })).toBe(true);
    expect(isSceneEmpty(scene('b', 0, 1))).toBe(false);
    expect(FEATURE_BLENDER_MOTION).toBe('blender-motion');
  });

  it('draws no part: it has none, and no page for a layer to be drawn on', () => {
    expect(partsOf(scene('b', 0, 1))).toEqual([]);
    expect(partsOf(part('a', 0, 1, { with: [{ part: 'glass-card' }] }))).toEqual(['toggle', 'glass-card']);
    expect(pageParts(script(), 1)).toEqual([]);
  });

  it('is skipped by the layers rules instead of failing them', () => {
    const withLayer: Script = { ...script(), layers: [{ id: 'l1', items: [{ part: 'toggle', start: 0, end: 48 }] }] };
    expect(() => layerProblems(withLayer, CATALOG)).not.toThrow();
  });

  it('still covers the song with its cuts', () => {
    expect(covers(script(), 48)).toBe(true);
  });
});

describe('turning a piece into a scene and back', () => {
  it('keeps the id, the cut, the section and the transition and drops everything of a part', () => {
    const full: Script = { version: 1, pieces: [part('p1', 0, 10, { section: 'verse', transition_seconds: 1, mode: 'dark', with: [{ part: 'glass-card' }], lines: [{ text: 'hi' }], hit: { word: 'hi', at: 1, length: 1 }, animate: { on: [{ t: 0, value: true }] }, design: { display: 'Inter' } })] };
    const next = setScene(full, 0, DESCRIPTION);
    expect(next.pieces[0]).toEqual({ id: 'p1', start: 0, end: 10, section: 'verse', transition_seconds: 1, blender: { description: DESCRIPTION } });
    expect(full.pieces[0].part).toBe('toggle');
  });

  it('starts with an empty description until one is written', () => {
    const next = setScene(script(), 0, {});
    expect(isSceneEmpty(next.pieces[0])).toBe(true);
  });

  it('changes the description of the one it is, and leaves the script alone for the same one', () => {
    const changed = setScene(script(), 1, { version: 1, camera: { lens: 35 } });
    expect(changed.pieces[1].blender?.description).toEqual({ version: 1, camera: { lens: 35 } });
    const s = script();
    expect(setScene(s, 1, s.pieces[1].blender!.description)).toBe(s);
    expect(setScene(s, 9, DESCRIPTION)).toBe(s);
  });

  it('gives a part back: the scene goes, and the part comes with its defaults', () => {
    const next = setPart(script(), 1, 'toggle', CATALOG);
    expect(next.pieces[1]).toMatchObject({ id: 'p2', start: 10, end: 30, section: 'chorus', part: 'toggle' });
    expect(next.pieces[1].blender).toBeUndefined();
    expect(next.pieces[1].params).toBeDefined();
  });
});

describe('what edits a part does not do to a 3D piece', () => {
  it('leaves the script as it is for every edit of the fields a 3D piece does not have', () => {
    const s = script();
    expect(setParams(s, 1, { on: false })).toBe(s);
    expect(setStage(s, 1, { background: 'x' })).toBe(s);
    expect(setMode(s, 1, 'light')).toBe(s);
    expect(setHit(s, 1, { word: 'a', at: 11, length: 1 })).toBe(s);
    expect(setPieceDesign(s, 1, { display: 'Inter' })).toBe(s);
    expect(addExtra(s, 1, 'glass-card', CATALOG)).toBe(s);
    expect(removeExtra(s, 1, 0)).toBe(s);
    expect(addLine(s, 1, { text: 'hi' }, { words: [] })).toBe(s);
    expect(setKeyframes(s, 1, 'on', [{ t: 0, value: true }])).toBe(s);
  });

  it('does not split it: its description is timed for the whole piece', () => {
    const s = script();
    expect(splitPiece(s, 1, 20, 'p9', { words: [] })).toBe(s);
  });

  it('clears the animation of the other pieces and leaves it alone', () => {
    const next = clearAnimate(script());
    expect(next.pieces[1]).toEqual(script().pieces[1]);
  });
});
