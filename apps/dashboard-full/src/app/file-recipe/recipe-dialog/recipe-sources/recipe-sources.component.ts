import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

import { RecipeSource } from '../../../core/api.models';

/**
 * What the file was made on that it does not carry and nobody can download: a song the person brought. Whoever opens the file has to bring it; the hash says whether
 * the one they bring is the same. Nothing is offered to install or fetch.
 */
@Component({
  selector: 'app-recipe-sources',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  templateUrl: './recipe-sources.component.html',
  styleUrl: './recipe-sources.component.scss',
})
export class RecipeSourcesComponent {
  readonly sources = input.required<RecipeSource[]>();

  /** The start of a hash, enough to tell two songs apart by eye; the whole one is in the tooltip. */
  protected short(hash: string | undefined): string {
    return hash ? hash.slice(0, 8) : '';
  }

  /** Seconds as `31.5 s`, or `2:05` from a minute on. */
  protected length(seconds: number | undefined): string {
    if (seconds === undefined || !Number.isFinite(seconds)) return '';
    if (seconds < 60) return `${Math.round(seconds * 10) / 10} s`;
    const whole = Math.round(seconds);
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
  }
}
