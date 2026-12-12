import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { Shot } from '@lab/animation-core';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { formatClock } from '../../shared/format';
import { GLYPHS, SUBJECTS, glyphOf, shotLabel } from './shot-label';

/** From this many shots on, a bar is too narrow to carry its letter: the letter stays in the tooltip. */
const GLYPHS_UP_TO = 60;
/** A bar is never drawn shorter than this share of the strip's height, so a still shot is still seen. */
const MIN_HEIGHT = 8;

const round = (n: number): number => Math.round(n * 1000) / 1000;

/**
 * The shots of a reference as a strip scaled to its duration: one bar for each, as high as the picture moves in it and in its main colour, a notch where its
 * cut fell on a beat and, when the shots were read, the letter of what filled the screen. Colour is never the only cue: the tooltip says it all.
 */
@Component({
  selector: 'app-shot-strip',
  templateUrl: './shot-strip.html',
  styleUrl: './shot-strip.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShotStrip {
  readonly shots = input.required<readonly Shot[]>();
  /** The length of the video, in seconds. */
  readonly duration = input.required<number>();

  protected readonly t = textsFor(inject(LanguageService).lang).references.breakdown;
  protected readonly subjects = SUBJECTS.map((subject) => ({ subject, glyph: GLYPHS[subject] }));
  protected readonly read = computed(() => this.shots().some((s) => s.read));
  protected readonly bars = computed(() => {
    const total = Math.max(this.duration(), this.shots().at(-1)?.end ?? 0, 1);
    const letters = this.shots().length <= GLYPHS_UP_TO;
    return this.shots().map((s) => ({
      index: s.index,
      left: round((s.start / total) * 100),
      width: Math.max(round(((s.end - s.start) / total) * 100), 0.2),
      height: Math.max(Math.round(s.motion * 100), MIN_HEIGHT),
      colour: s.colour ?? null,
      beatCut: s.beatCut === true,
      glyph: letters ? glyphOf(s) : null,
      label: shotLabel(s, this.t, formatClock),
    }));
  });
}
