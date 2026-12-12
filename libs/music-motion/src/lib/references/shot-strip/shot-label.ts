import type { Shot } from '@lab/animation-core';

import type { BreakdownTexts } from '../../core/texts';

/** The letter a read shot shows for what filled its screen; `?` when the model could not say, nothing when the shot was not read. */
export const GLYPHS: Record<NonNullable<Shot['read']>['subject'], string> = { typography: 'T', figure: '●', chart: '▮', ui: '▭', photo: '◧', abstract: '~', empty: '·', unknown: '?' };

export const SUBJECTS = Object.keys(GLYPHS) as (keyof typeof GLYPHS)[];

export const glyphOf = (shot: Shot): string | null => (shot.read ? GLYPHS[shot.read.subject] : null);

/** What the reading of a shot says, in words; empty when the shot was not read or the model could not say what it showed. */
export function readingText(shot: Shot, t: BreakdownTexts): string {
  const r = shot.read;
  if (!r || r.subject === 'unknown') return '';
  return t.reading(t.subject[r.subject], t.text[r.text], t.textSize[r.textSize], t.entrance[r.entrance], t.camera[r.camera]);
}

/** The tooltip and the accessible label of a shot: where it is, how much it moves, whether its cut fell on a beat and what the model saw. */
export function shotLabel(shot: Shot, t: BreakdownTexts, clock: (seconds: number) => string): string {
  const parts = [t.shot.title(shot.index, clock(shot.start), clock(shot.end)), shot.motion < 0.02 ? t.shot.still : t.shot.motion(shot.motion.toFixed(2))];
  if (shot.beatCut) parts.push(t.shot.beatCut);
  const reading = readingText(shot, t);
  if (reading) parts.push(reading);
  return parts.join(' · ');
}
