import { dump, load } from 'js-yaml';

import type { Scene } from '../../../port/model';

type Doc = { scenes?: Record<string, unknown>[] } & Record<string, unknown>;

const read = (yaml: string): Doc => {
  const doc = load(yaml);
  return doc && typeof doc === 'object' ? (doc as Doc) : {};
};
const write = (doc: Doc): string => dump(doc, { lineWidth: -1, noRefs: true });

/** The scenes that go on from this one: they lose their start if it moves or goes. */
export const dependants = (scenes: readonly Scene[], id: string): string[] => scenes.filter((s) => s.dependsOn === id).map((s) => s.id);

/** The scenes whose clip ends on this one's first picture (key frames): they lose their end if it moves before them or goes. */
export const endedBy = (scenes: readonly Scene[], id: string): string[] => scenes.filter((s) => s.endFrom === id).map((s) => s.id);

/** Whether a scene is the head of a chain: another goes on from it. */
export const isHead = (scenes: readonly Scene[], id: string): boolean => dependants(scenes, id).length > 0;

/** The definition without the scene. The ones that went on from it stop going on from anything (they lose their start and draw their own first picture from their prompt, and their `refresh`, which the server refuses without a `depends_on`) and the ones whose clip ended on it end on nothing. */
export function removeScene(yaml: string, id: string): string {
  const doc = read(yaml);
  const scenes = (doc.scenes ?? []).filter((s) => s['id'] !== id).map((s) => {
    if (s['depends_on'] !== id && s['end_from'] !== id) return s;
    const { depends_on: lostStart, end_from: lostEnd, refresh: lostRefresh, ...rest } = s;
    const keepsStart = lostStart !== undefined && lostStart !== id;
    return { ...rest, ...(keepsStart ? { depends_on: lostStart } : {}), ...(keepsStart && lostRefresh !== undefined ? { refresh: lostRefresh } : {}), ...(lostEnd !== undefined && lostEnd !== id ? { end_from: lostEnd } : {}) };
  });
  return write({ ...doc, scenes });
}

/** The definition with the scene one place earlier (`-1`) or later (`1`); the same text when it cannot move. */
export function moveScene(yaml: string, id: string, by: -1 | 1): string {
  const doc = read(yaml);
  const scenes = [...(doc.scenes ?? [])];
  const at = scenes.findIndex((s) => s['id'] === id);
  const to = at + by;
  if (at < 0 || to < 0 || to >= scenes.length) return yaml;
  [scenes[at], scenes[to]] = [scenes[to], scenes[at]];
  return write({ ...doc, scenes });
}

/** The definition with the scene's prompt changed; nothing else of the scene is touched. */
export function setPrompt(yaml: string, id: string, prompt: string): string {
  const doc = read(yaml);
  return write({ ...doc, scenes: (doc.scenes ?? []).map((s) => (s['id'] === id ? { ...s, prompt } : s)) });
}

/** The definition with the scene's `retouch_refs` set (up to three more pictures the edit looks at); empty removes the field. Nothing else of the scene is touched. */
export function setRetouchRefs(yaml: string, id: string, refs: readonly string[]): string {
  const doc = read(yaml);
  return write({
    ...doc,
    scenes: (doc.scenes ?? []).map((s) => {
      if (s['id'] !== id) return s;
      const { retouch_refs: _before, ...rest } = s;
      return refs.length ? { ...rest, retouch_refs: [...refs] } : rest;
    }),
  });
}
