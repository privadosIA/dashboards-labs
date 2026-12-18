import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { ConfirmService } from '@lab/confirm-ui';
import { pickSchema } from '@lab/forms-kit';
import { AutoAnimateDirective } from '@lab/motion-ui';
import type { StoryInput, StoryText } from '@lab/story-kit';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { FailureCard } from '../failure-card/failure-card';
import { AUTO, WriterPick, type WriterChoice } from '../../shared/writer-pick/writer-pick';
import { StoryStore } from '../story.store';
import enForm from './dynamic/story-form.en.json';
import esForm from './dynamic/story-form.es.json';

type FormModel = Record<string, unknown>;

/** The most the server takes for the story, and the lengths it takes for a timed one. */
export const TEXT_LIMIT = 20000;
export const MIN_SECONDS = 10;
export const MAX_SECONDS = 600;

const text = (v: unknown): string => (typeof v === 'string' ? v : '');

/** What the form says, as the request: only what was given, and no length for a story that is as long as it needs. */
export function requestOf(m: FormModel, lang: string): StoryText {
  const timed = m['mode'] === 'timed';
  const idea = text(m['idea']).trim();
  const provider = text(m['provider']).trim();
  const model = text(m['model']).trim();
  return {
    text: text(m['text']),
    mode: timed ? 'timed' : 'narrative',
    ...(timed ? { seconds: Number(m['seconds']) } : {}),
    language: text(m['language']) || lang,
    ...(idea ? { idea } : {}),
    ...(provider ? { provider } : {}),
    ...(model ? { model } : {}),
  };
}

/** What stops the story from being sent, if anything: the text is empty or too long, or the seconds are not a whole number from 10 to 600. */
export function problemOf(m: FormModel): 'text' | 'seconds' | null {
  const t = text(m['text']);
  if (t.trim().length === 0 || t.length > TEXT_LIMIT) return 'text';
  if (m['mode'] === 'timed') {
    const n = typeof m['seconds'] === 'number' ? m['seconds'] : Number.NaN;
    if (!Number.isInteger(n) || n < MIN_SECONDS || n > MAX_SECONDS) return 'seconds';
  }
  return null;
}

/** The first step: the story, how long it should be, the language the characters speak and the model that writes the treatment. */
@Component({
  selector: 'lab-story-step',
  imports: [DynamicFormComponent, AutoAnimateDirective, FailureCard, WriterPick],
  templateUrl: './story-step.html',
  styleUrl: './story-step.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StoryStep {
  protected readonly store = inject(StoryStore);
  private readonly confirmService = inject(ConfirmService);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang);
  protected readonly schema = pickSchema('story-form', { en: enForm, es: esForm }, this.lang);

  protected readonly model = signal<FormModel>({ text: '', mode: 'narrative', seconds: 60, language: this.lang });
  /** Who writes the treatment: the two combos; Automatic sends neither. */
  protected readonly writer = signal<WriterChoice>(AUTO);
  protected readonly problem = computed(() => problemOf(this.model()));
  protected readonly hasTreatment = computed(() => this.store.story()?.treatment != null);
  protected readonly writing = computed(() => this.store.busy() === 'give');
  protected readonly canGive = computed(() => this.problem() === null && this.store.canWrite());
  /** What the form was last filled with from the server, so a read that brings the same story does not overwrite what the person is typing. */
  private seeded = '';

  constructor() {
    this.store.loadWriters();
    // What the server holds is what the form starts with: the story given before (text, length, language) is shown again to edit.
    effect(() => {
      const input = this.store.story()?.input ?? null;
      const key = JSON.stringify(input);
      untracked(() => {
        if (key === this.seeded) return;
        this.seeded = key;
        if (input) this.model.update((m) => ({ ...m, ...seedOf(input) }));
      });
    });
  }

  protected async give(): Promise<void> {
    if (!this.canGive()) return;
    if (this.hasTreatment()) {
      const { confirmed } = await this.confirmService.ask({ question: this.t.story.replace.question, confirmLabel: this.t.story.replace.confirm, detail: this.t.story.replace.detail });
      if (!confirmed) return;
    }
    this.store.give(requestOf({ ...this.model(), ...this.writer() }, this.lang));
  }
}

function seedOf(input: StoryInput): FormModel {
  return { text: input.text, mode: input.mode, ...(input.seconds != null ? { seconds: input.seconds } : {}), language: input.language };
}
