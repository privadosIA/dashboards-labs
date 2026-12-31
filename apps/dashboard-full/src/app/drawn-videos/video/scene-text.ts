import { FilmScene } from '../drawn-videos.types';

/** What is sung in a scene, as one line. */
export const lineOf = (scene: FilmScene): string => (scene.lines ?? []).map((l) => (l.words ?? []).map((w) => w.text).join(' ')).join(' / ');

/** What is read in a scene: what is sung, unless the person wrote something else, which may be nothing. */
export const readOf = (scene: FilmScene): string => scene.text ?? lineOf(scene);

const bare = (line: string) => line.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** The other scenes where the same line comes back, by number from 0. */
export function sameLineAs(scenes: readonly FilmScene[], index: number): number[] {
  const line = scenes[index] ? bare(lineOf(scenes[index])) : '';
  return line ? scenes.flatMap((s, i) => (i !== index && bare(lineOf(s)) === line ? [i] : [])) : [];
}

/** Why the server does not take the phrase of scene `number` (from 1), in the person's language; empty when it says nothing of it. */
export function phraseProblem(said: string, number: number): string {
  const of = (what: string) => new RegExp(`\\bscene ${number}: ${what}`).exec(said);
  const fits = of('\\d+ words do not fit in the time of its line: (\\d+) fit');
  if (fits) return $localize`:@@drawn.phrase.fits:Only ${fits[1]}:count: words fit in the time of this line.`;
  if (of('the text is longer than')) return $localize`:@@drawn.phrase.long:The phrase is longer than 120 characters.`;
  if (of('a word of the text is longer than')) return $localize`:@@drawn.phrase.longWord:A word of the phrase is longer than 24 characters.`;
  return '';
}
