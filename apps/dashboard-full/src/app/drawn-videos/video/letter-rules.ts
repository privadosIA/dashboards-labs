import { FilmPlan, FilmScene, Lettering, LookLetters, PlanLetter } from '../drawn-videos.types';

/** How the letter of a video and of a scene is chosen, as the server checks it. What is absent is what is below: the look's own for the video, the video's for a scene. */

/** Without the empty ones and in one order, so that two that say the same are the same. */
export const tidyLettering = (of: Lettering | undefined): Lettering => Object.fromEntries(Object.entries(of ?? {}).filter(([, v]) => v).sort(([a], [b]) => a.localeCompare(b)));

export type LetterKey = 'font' | 'size' | 'color' | 'accent' | 'place' | 'enter' | 'big';

/** What applies of one thing: what is said here or, if nothing, what is below. A large word nobody speaks of goes over the picture. */
export const chosen = (own: Lettering, below: Lettering, key: LetterKey): string => own[key] || below[key] || (key === 'big' ? 'over' : '');

/** `own` with one thing chosen. What is below already is not said again. A typeface takes the weight that goes with it. */
export function choose(own: Lettering, below: Lettering, key: LetterKey, value: string): Lettering {
  const next: Lettering = { ...own, [key]: value };
  if (value === chosen({}, below, key)) delete next[key];
  if (key === 'font') delete next.weight;
  return tidyLettering(next);
}

/** The colours that are read in every one of those lights. */
export const readableColors = (letters: LookLetters, lights: readonly string[]): LookLetters['colors'] => letters.colors.filter((c) => lights.every((light) => c.lights[light]));

export const lightOf = (scene: FilmScene | undefined): string => scene?.light || 'day';

/** The letter of the whole film, as the plan says it. */
export function letterOf(plan: FilmPlan): PlanLetter {
  const lettering = tidyLettering(plan.lettering);
  return { ...(plan.letter === false ? { letter: false } : {}), ...(Object.keys(lettering).length ? { lettering } : {}) };
}

export const sameLetter = (a: PlanLetter, b: PlanLetter): boolean => JSON.stringify([a.letter !== false, tidyLettering(a.lettering)]) === JSON.stringify([b.letter !== false, tidyLettering(b.lettering)]);

/** The plan with that letter in place of its own. */
export function withLetter(plan: FilmPlan, letter: PlanLetter): FilmPlan {
  const next: FilmPlan = { ...plan };
  delete next.letter;
  delete next.lettering;
  return { ...next, ...letter };
}
