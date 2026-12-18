import { ChangeDetectionStrategy, Component, inject, input, output, viewChild } from '@angular/core';
import type { Film } from '@lab/story-kit';
import { LabWindow } from '@lab/window-ui';

import { LanguageService } from '../../../core/language';
import { textsFor } from '../../../core/texts';

/** One thing the film uses, said in words: what it is and which one. */
export interface UsedRow {
  id: string;
  label: string;
  value: string;
}

/**
 * What the film is going to be, said before it is made: its scenes and seconds, everything it uses (the models of the pictures, of the retouch and of the animation, the voices, the music) and what the server warns about, with Cancel and Make (which also sends it to the Run). In the shared window (`@lab/window-ui`: top layer, its own focus trap, Escape, a bar that moves it, a corner that resizes it and a maximize). It only shows: the check comes in, the answer goes out, and nothing here asks the server anything.
 */
@Component({
  selector: 'lab-film-summary',
  imports: [LabWindow],
  templateUrl: './film-summary.html',
  styleUrl: './film-summary.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilmSummary {
  /** The check (a dry run) of the film. */
  readonly film = input.required<Film>();
  /** What it uses, row by row (the step says them: it knows the models and the story). */
  readonly rows = input.required<readonly UsedRow[]>();
  /** Make the film was pressed. */
  readonly confirmed = output<void>();
  /** Cancel, Escape or a press outside. */
  readonly cancelled = output<void>();

  protected readonly t = textsFor(inject(LanguageService).lang).film.summary;
  private readonly window = viewChild.required(LabWindow);
  private finished = false;

  protected make(): void {
    this.finished = true;
    this.window().close();
    this.confirmed.emit();
  }

  protected cancel(): void {
    this.window().close();
  }

  /** The window closed by its ×, Escape, Cancel or a press outside: nothing is made. */
  protected closedNow(): void {
    if (this.finished) return;
    this.finished = true;
    this.cancelled.emit();
  }
}
