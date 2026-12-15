import type { Continuity, ProjectChoices, Scene } from '../../../port/model';

/** What the scenes of a project are made of. */
export interface SceneCounts {
  total: number;
  /** Drawn from their own prompt. */
  own: number;
  /** Going on from another scene (they have no picture of their own). */
  continuing: number;
  /** Redrawing a cast member from a picture of the cast. */
  redrawn: number;
  /** Animated, as the project says (`animate: true`). */
  animated: number;
}

/**
 * Counts the scenes by how they are made: one that goes on from another is `continuing` (even when it also names a picture to redraw, since it has no picture of its own),
 * one that names a picture of the cast is `redrawn`, the rest are drawn from their own prompt. `animated` is the project's own count.
 */
export function summarise(scenes: readonly Pick<Scene, 'dependsOn' | 'retouch'>[], animated = 0): SceneCounts {
  let continuing = 0;
  let redrawn = 0;
  for (const s of scenes) {
    if (s.dependsOn) continuing++;
    else if (s.retouch) redrawn++;
  }
  return { total: scenes.length, own: scenes.length - continuing - redrawn, continuing, redrawn, animated };
}

/**
 * The continuity of the project as the summary says it. A project is not told its continuity: it is how the Project step asked the server to build it. When the step made
 * this very project in this session the choice is exact; otherwise it is read from the scenes in coarse words, because `cast` and `continuous` look alike there
 * (both redraw the cast) and a scene may go on from another in any continuity.
 */
export type ContinuityReading = { exact: true; continuity: Continuity } | { exact: false; read: 'keyframes' | 'cast-pictures' | 'look' };

export function continuityOf(scenes: readonly Pick<Scene, 'retouch' | 'endFrom'>[], made?: { id: string; choices?: Pick<ProjectChoices, 'continuity'> } | null, project?: string): ContinuityReading {
  if (made && made.id === project && made.choices?.continuity) return { exact: true, continuity: made.choices.continuity };
  if (scenes.some((s) => s.endFrom)) return { exact: false, read: 'keyframes' };
  if (scenes.some((s) => s.retouch)) return { exact: false, read: 'cast-pictures' };
  return { exact: false, read: 'look' };
}

/** A model as a person reads it: the file name without its folder or extension (`models/video/ltx-2.3.gguf` is `ltx-2.3`). */
export function modelName(path: string): string {
  const file = path.split('/').pop() ?? path;
  return file.replace(/\.(safetensors|gguf|ckpt|pt|onnx)$/i, '');
}
