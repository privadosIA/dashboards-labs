import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute } from '@angular/router';
import { ConfirmDelete, type ConfirmRequest } from '@lab/confirm-ui';
import { AutoAnimateDirective } from '@lab/motion-ui';
import { map } from 'rxjs';

import { LanguageService } from '../core/language';
import { revealWhenSettled } from '../core/reveal';
import { textsFor } from '../core/texts';
import { BeatsStep } from './beats-step/beats-step';
import { CastStep } from './cast-step/cast-step';
import { FilmStep } from './film-step/film-step';
import { PromptsStep } from './prompts-step/prompts-step';
import { StoryStep } from './story-step/story-step';
import { TreatmentStep } from './treatment-step/treatment-step';
import { VoicesStep } from './voices-step/voices-step';
import { BAR, currentOf, stepsOf, type BarId, type StepInfo } from './steps';
import { StoryStore } from './story.store';

/** The page of the story of a project: a bar of the seven steps and the one the server asks for, drawn from the one answer it gives. */
@Component({
  selector: 'lab-story-page',
  imports: [AutoAnimateDirective, BeatsStep, CastStep, ConfirmDelete, FilmStep, MatIconModule, PromptsStep, StoryStep, TreatmentStep, VoicesStep],
  providers: [StoryStore],
  templateUrl: './story.page.html',
  styleUrl: './story.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StoryPage {
  protected readonly store = inject(StoryStore);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang);
  private readonly project = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('project') ?? '')), { initialValue: '' });

  /** What the shared confirmation asks before the story is thrown away: what goes with it and what stays. */
  protected readonly startOverRequest: ConfirmRequest = {
    question: this.t.startOver.question,
    confirmLabel: this.t.startOver.confirm,
    lost: this.t.startOver.lost,
    kept: this.t.startOver.kept,
  };
  /** Start from zero is offered while the project has a story to throw away. */
  protected readonly hasStory = computed(() => this.store.story()?.input != null);

  protected readonly steps = computed(() => stepsOf(this.store.story()));
  /** The step the server asks for. */
  protected readonly current = computed(() => currentOf(this.store.story()));
  /** A step the person went back to; `null` follows the server. */
  private readonly picked = signal<BarId | null>(null);
  protected readonly shown = computed<BarId>(() => this.picked() ?? this.current());
  private readonly title = viewChild<ElementRef<HTMLElement>>('stepTitle');
  private readonly pagerNav = viewChild<ElementRef<HTMLElement>>('pagerNav');

  /** The step before the open one and the one after it: the buttons under the step go to them. The next one may be locked (it then says what it waits for). */
  protected readonly previous = computed(() => this.steps()[this.steps().findIndex((s) => s.id === this.shown()) - 1] ?? null);
  protected readonly next = computed(() => this.steps()[this.steps().findIndex((s) => s.id === this.shown()) + 1] ?? null);

  constructor() {
    effect(() => {
      const id = this.project();
      if (id) untracked(() => this.store.open(id));
    });
    // The screen is long: when a job ends (the writing, the saving, the approving) the page goes down to the buttons under the step, so what to do next is in sight.
    let wasBusy = false;
    effect(() => {
      const busy = this.store.busy() !== null;
      const ended = wasBusy && !busy;
      wasBusy = busy;
      if (ended) untracked(() => revealWhenSettled(() => this.pagerNav()?.nativeElement));
    });
    // When the server moves on (the treatment was approved, a story was given again) the page follows it, except when the voices or the prompts were just written: that step stays, with the result.
    let before: BarId | null = null;
    effect(() => {
      const now = this.current();
      untracked(() => {
        const hold = this.store.holdStep();
        this.picked.set(hold !== null && before === hold ? hold : null);
        before = now;
      });
    });
  }

  protected go(id: BarId): void {
    if (!this.steps().find((s) => s.id === id)?.enabled) return;
    this.picked.set(id === this.current() ? null : id);
    queueMicrotask(() => this.title()?.nativeElement.focus());
  }

  /** What a step says about itself to a screen reader: its state, and what it waits for. */
  protected hint(s: StepInfo): string {
    return s.state === 'waiting' ? this.t.hint.waiting(this.t.steps[s.need ?? 'story']) : s.state === 'done' ? this.t.hint.done : this.t.hint.todo;
  }

  protected readonly bar = BAR;
}
