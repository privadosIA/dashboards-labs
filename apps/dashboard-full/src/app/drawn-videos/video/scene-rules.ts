import { FilmScene, Lettering, LookChoice, LookDetail, LookPiece } from '../drawn-videos.types';
import { tidyLettering } from './letter-rules';
import { readOf } from './scene-text';

/** What the person can choose of a scene, and what each choice allows, as the server checks it. */

export const FIGURE = 'figure';
/** A scene takes six pieces at most: the main one and these. */
export const MAX_OTHERS = 5;
/** At most two pieces act besides the figure, as the server checks it. */
export const MAX_ACTING = 2;

export interface SceneChoice {
  set: string;
  light: string;
  main: string;
  others: string[];
  does: string;
  shot: string;
  word: string;
  /** What is read; `null` is what is sung, and empty is nothing. */
  text: string | null;
  acts: Record<string, string>;
  /** What this scene alone says of its letter; empty is as in the whole video. */
  lettering: Lettering;
}

export const choiceOf = (scene: FilmScene): SceneChoice => ({
  set: scene.set ?? '',
  light: scene.light ?? '',
  main: scene.objects[0] ?? '',
  others: scene.objects.slice(1),
  does: scene.does ?? '',
  shot: scene.shot,
  word: scene.word ?? '',
  text: scene.text ?? null,
  acts: sorted(scene.acts),
  lettering: tidyLettering(scene.lettering),
});

/** Without the empty ones and in one order, so that two that say the same are the same. */
const sorted = (of: Record<string, string> | undefined): Record<string, string> => Object.fromEntries(Object.entries(of ?? {}).filter(([, v]) => v).sort(([a], [b]) => a.localeCompare(b)));

/** Whether two scenes show the same. */
export const sameScene = (a: FilmScene, b: FilmScene): boolean => JSON.stringify(choiceOf(a)) === JSON.stringify(choiceOf(b));

export const pieceOf = (look: LookDetail, name: string): LookPiece | undefined => look.pieces.find((p) => p.name === name);

export type ChoicePart = 'set' | 'light' | 'things' | 'does' | 'acts' | 'text' | 'shot' | 'word' | 'lettering';

const PARTS: Record<ChoicePart, (keyof SceneChoice)[]> = {
  set: ['set'],
  light: ['light'],
  things: ['main', 'others'],
  does: ['does'],
  acts: ['acts'],
  text: ['text'],
  shot: ['shot'],
  word: ['word'],
  lettering: ['lettering'],
};

const same = (a: SceneChoice, b: SceneChoice, keys: (keyof SceneChoice)[]) => keys.every((key) => JSON.stringify(a[key]) === JSON.stringify(b[key]));

/** The parts in which two choices differ. */
export const differs = (a: SceneChoice, b: SceneChoice): ChoicePart[] => (Object.keys(PARTS) as ChoicePart[]).filter((part) => !same(a, b, PARTS[part]));

/**
 * What a proposal changes of the saved scene, put over what the panel has: what the person had changed and the proposal
 * does not touch, stays.
 */
export function proposedOver(current: SceneChoice, saved: FilmScene, proposed: FilmScene): SceneChoice {
  const next = choiceOf(proposed);
  // the letter is never proposed: an answer without it does not take off the person's
  const touched = differs(choiceOf(saved), next)
    .filter((part) => part !== 'lettering')
    .flatMap((part) => PARTS[part]);
  return { ...current, ...Object.fromEntries(touched.map((key) => [key, next[key]])) };
}

/**
 * The choice with the figure where it can be: the main thing, or not there; with a movement when it is there. Any thing and any movement
 * goes in any place: the server draws it.
 */
export function settle(choice: SceneChoice, look: LookDetail): SceneChoice {
  const main = choice.main || FIGURE;
  const others = choice.others.filter((n) => n !== main && n !== FIGURE);
  return { ...choice, main, others, does: main === FIGURE ? choice.does || (look.gestures[0]?.name ?? '') : '' };
}

/**
 * The scene with what was chosen. The way into the next scene is not offered: the server has one, `window`, and a scene
 * changed goes with it (a `portal` or a `stretch` of an older plan is refused without the piece it took).
 */
export function sceneWith(scene: FilmScene, choice: SceneChoice): FilmScene {
  const objects = [choice.main, ...choice.others.filter((n) => n !== choice.main && n !== FIGURE)];
  const next: FilmScene = { ...scene, objects, shot: choice.shot, join: 'window' };
  if (choice.set) next.set = choice.set;
  if (choice.light) next.light = choice.light;
  if (choice.word) next.word = choice.word;
  else delete next.word;
  if (choice.main === FIGURE && choice.does) next.does = choice.does;
  else delete next.does;
  if (choice.main !== FIGURE) delete next.pair;
  delete next.text;
  if (choice.text !== null) next.text = choice.text.split(/\s+/).filter(Boolean).join(' ');
  delete next.acts;
  const acts = sorted(Object.fromEntries(Object.entries(choice.acts).filter(([piece]) => objects.includes(piece) && piece !== FIGURE)));
  if (Object.keys(acts).length) next.acts = acts;
  delete next.lettering;
  if (Object.keys(choice.lettering).length) next.lettering = tidyLettering(choice.lettering);
  return next;
}

/** The scene with the phrase of another one, for a line that comes back. A large word that is no longer read goes. */
export function withPhrase(scene: FilmScene, of: FilmScene): FilmScene {
  const next: FilmScene = { ...scene };
  delete next.text;
  if (of.text !== undefined) next.text = of.text;
  if (next.word && !wordsOf(next).includes(next.word)) delete next.word;
  return next;
}

/** The words read, as the server takes them: any of them can be written large. */
export const wordsOf = (scene: FilmScene): string[] => [
  ...new Set(
    readOf(scene)
      .replaceAll('’', "'")
      .split(/\s+/)
      .map((w) => w.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
      .filter(Boolean),
  ),
];

/** The shots on offer: never that of the scene before nor of the one after, but the one it has stays in sight. */
export const shotsFor = (look: LookDetail, current: string, neighbours: readonly string[]): LookChoice[] => look.shots.filter((s) => s.name === current || !neighbours.includes(s.name));

/** What is drawn again when some scenes change: each one and the one before it, whose page holds the join with it. */
export function redrawnWith(changed: Iterable<number>): ReadonlySet<number> {
  const out = new Set<number>();
  for (const i of changed) {
    out.add(i);
    if (i > 0) out.add(i - 1);
  }
  return out;
}

/** The seconds of video those scenes take: the others come from what the server has already drawn. */
export const secondsOf = (scenes: readonly { start: number; end: number }[], which: ReadonlySet<number>): number =>
  scenes.reduce((sum, scene, i) => sum + (which.has(i) ? scene.end - scene.start : 0), 0);
