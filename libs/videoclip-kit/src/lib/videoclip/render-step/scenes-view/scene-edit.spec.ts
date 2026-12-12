import { load } from 'js-yaml';

import type { Scene } from '../../../port/model';
import { dependants, endedBy, isHead, moveScene, removeScene, setPrompt, setRetouchRefs } from './scene-edit';

const YAML = 'project: x\nscenes:\n  - {id: p001a, prompt: a, retouch: cast-evan.png}\n  - {id: p001b, prompt: b, depends_on: p001a}\n  - {id: p002a, prompt: c}\n';
const ids = (y: string) => ((load(y) as { scenes: { id: string }[] }).scenes).map((s) => s.id);
const SCENES: Scene[] = [
  { id: 'p001a', prompt: 'a', retouch: 'cast-evan.png' },
  { id: 'p001b', prompt: 'b', dependsOn: 'p001a' },
  { id: 'p002a', prompt: 'c' },
];

describe('scene-edit', () => {
  it('finds who goes on from a scene', () => {
    expect(dependants(SCENES, 'p001a')).toEqual(['p001b']);
    expect(isHead(SCENES, 'p001a')).toBe(true);
    expect(isHead(SCENES, 'p002a')).toBe(false);
  });

  it('deletes a scene and keeps the rest of the definition', () => {
    const out = removeScene(YAML, 'p002a');
    expect(ids(out)).toEqual(['p001a', 'p001b']);
    expect((load(out) as { project: string }).project).toBe('x');
  });

  it('deleting the head of a chain leaves the scenes after it without a start to go on from', () => {
    const scenes = (load(removeScene(YAML, 'p001a')) as { scenes: Record<string, unknown>[] }).scenes;
    expect(scenes).toEqual([{ id: 'p001b', prompt: 'b' }, { id: 'p002a', prompt: 'c' }]);
  });

  it('finds who ends on the picture of a scene, deletes it without leaving a dangling end_from, and keeps end_from when only the prompt changes', () => {
    const kf = 'project: x\nscenes:\n  - {id: p001a, prompt: a, end_from: p001b}\n  - {id: p001b, prompt: b, end_from: p002a}\n  - {id: p002a, prompt: c}\n';
    const scenes: Scene[] = [{ id: 'p001a', prompt: 'a', endFrom: 'p001b' }, { id: 'p001b', prompt: 'b', endFrom: 'p002a' }, { id: 'p002a', prompt: 'c' }];
    expect(endedBy(scenes, 'p001b')).toEqual(['p001a']);
    expect(endedBy(scenes, 'p001a')).toEqual([]);
    const after = (load(removeScene(kf, 'p001b')) as { scenes: Record<string, unknown>[] }).scenes;
    expect(after).toEqual([{ id: 'p001a', prompt: 'a' }, { id: 'p002a', prompt: 'c' }]);
    const edited = (load(setPrompt(kf, 'p001a', 'new')) as { scenes: Record<string, unknown>[] }).scenes;
    expect(edited[0]).toEqual({ id: 'p001a', prompt: 'new', end_from: 'p001b' });
  });

  it('keeps the refresh of a chained scene when its prompt is edited, another scene is moved or another is deleted', () => {
    const refreshed = 'project: x\nscenes:\n  - {id: p001a, prompt: a}\n  - {id: p001b, prompt: b, depends_on: p001a, refresh: cast-evan.png}\n  - {id: p002a, prompt: c}\n';
    const keeps = (y: string) => (load(y) as { scenes: Record<string, unknown>[] }).scenes.find((s) => s['id'] === 'p001b');
    expect(keeps(setPrompt(refreshed, 'p001b', 'new'))).toEqual({ id: 'p001b', prompt: 'new', depends_on: 'p001a', refresh: 'cast-evan.png' });
    expect(keeps(moveScene(refreshed, 'p002a', -1))).toMatchObject({ refresh: 'cast-evan.png' });
    expect(keeps(removeScene(refreshed, 'p002a'))).toMatchObject({ depends_on: 'p001a', refresh: 'cast-evan.png' });
  });

  it('clears the refresh together with the depends_on when the head of a chain is deleted, and keeps it on a scene that still goes on from another', () => {
    const chain = 'project: x\nscenes:\n  - {id: p001a, prompt: a}\n  - {id: p001b, prompt: b, depends_on: p001a, refresh: cast-evan.png}\n  - {id: p001c, prompt: c, depends_on: p001b, refresh: cast-evan.png}\n';
    const scenes = (load(removeScene(chain, 'p001a')) as { scenes: Record<string, unknown>[] }).scenes;
    expect(scenes[0]).toEqual({ id: 'p001b', prompt: 'b' });
    expect(scenes[1]).toEqual({ id: 'p001c', prompt: 'c', depends_on: 'p001b', refresh: 'cast-evan.png' });
  });

  it('moves a scene one place and stays put at the ends', () => {
    expect(ids(moveScene(YAML, 'p002a', -1))).toEqual(['p001a', 'p002a', 'p001b']);
    expect(moveScene(YAML, 'p001a', -1)).toBe(YAML);
    expect(moveScene(YAML, 'p002a', 1)).toBe(YAML);
  });

  it('changes only the prompt of a scene, so a chained scene keeps what it has', () => {
    const scenes = (load(setPrompt(YAML, 'p001b', 'new')) as { scenes: Record<string, unknown>[] }).scenes;
    expect(scenes[1]).toEqual({ id: 'p001b', prompt: 'new', depends_on: 'p001a' });
    expect(scenes[0]['retouch']).toBe('cast-evan.png');
  });

  it('sets and clears the retouch_refs of a scene and touches nothing else', () => {
    const set = (load(setRetouchRefs(YAML, 'p001a', ['cast-mara.png', 'cast-luis.png'])) as { scenes: Record<string, unknown>[] }).scenes;
    expect(set[0]).toEqual({ id: 'p001a', prompt: 'a', retouch: 'cast-evan.png', retouch_refs: ['cast-mara.png', 'cast-luis.png'] });
    expect(set[1]).toEqual({ id: 'p001b', prompt: 'b', depends_on: 'p001a' });
    const cleared = (load(setRetouchRefs(setRetouchRefs(YAML, 'p001a', ['cast-mara.png']), 'p001a', [])) as { scenes: Record<string, unknown>[] }).scenes;
    expect(cleared[0]).toEqual({ id: 'p001a', prompt: 'a', retouch: 'cast-evan.png' });
    expect((load(setPrompt(setRetouchRefs(YAML, 'p001a', ['cast-mara.png']), 'p001a', 'new')) as { scenes: Record<string, unknown>[] }).scenes[0]).toMatchObject({ retouch_refs: ['cast-mara.png'] });
  });
});
