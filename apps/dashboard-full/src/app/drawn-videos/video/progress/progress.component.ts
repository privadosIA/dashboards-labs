import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { clockOf, minutesOf } from '../../drawn-text';
import { Film, FilmStep } from '../../drawn-videos.types';

const ORDER: readonly FilmStep[] = ['listening', 'planning', 'drawing'];

/** The steps of the server in plain words, each with its own bar: there is no total percentage to invent. */
@Component({
  selector: 'app-drawn-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, MatProgressBarModule],
  templateUrl: './progress.component.html',
  styleUrl: './progress.component.scss',
})
export class FilmProgressComponent {
  readonly film = input.required<Film>();

  private readonly now = signal(Date.now());

  constructor() {
    const tick = setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(tick));
  }

  protected readonly steps = computed(() => {
    const film = this.film();
    const at = ORDER.indexOf(film.step);
    return ORDER.map((step, i) => ({
      step,
      state: i < at ? 'done' : i === at ? 'now' : 'pending',
      // listening and thinking are one piece of work each: there is nothing to count in them
      value: i === at && step === 'drawing' && film.total > 0 ? Math.round((film.done / film.total) * 100) : null,
    }));
  });

  /** How long it has been going: the step when the server says when it began, the whole work otherwise. */
  protected readonly elapsed = computed(() => {
    const film = this.film();
    const since = Date.parse(film.step_started_at || film.started_at);
    if (!Number.isFinite(since)) return null;
    return { time: clockOf(Math.max(0, (this.now() - since) / 1000)), ofStep: !!film.step_started_at };
  });

  /** What is left of the whole work: only what the server says, never worked out here. */
  protected readonly minutesLeft = computed(() => (this.film().seconds_left ? minutesOf(this.film().seconds_left!) : null));
}
