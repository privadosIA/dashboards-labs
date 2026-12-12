import type { SceneDescriptions } from '@lab/dataset-import';

import { parseText } from './markers';

/** The `Blender:` marker of an entry: the file name of its 3D scene. */
export const BLENDER_MARKER = 'Blender';

/** The files the entries of a dataset name with a `Blender:` line, in the order they appear, without repeats. A text that is not a JSON list of tuples names none. */
export function blenderNames(raw: string): string[] {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const names: string[] = [];
  for (const entry of data) {
    if (!Array.isArray(entry) || typeof entry[3] !== 'string') continue;
    const name = parseText(entry[3]).markers.find((m) => m.name === BLENDER_MARKER)?.value.trim();
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

/** What goes to the server's preview and Create: the descriptions that a `Blender:` line of the dataset still names, and no other (the server warns about a file nobody names and refuses a Create that carries one). */
export function usedDescriptions(raw: string, descriptions: SceneDescriptions): Record<string, Record<string, unknown>> {
  const used: Record<string, Record<string, unknown>> = {};
  for (const name of blenderNames(raw)) if (descriptions[name]) used[name] = descriptions[name];
  return used;
}
