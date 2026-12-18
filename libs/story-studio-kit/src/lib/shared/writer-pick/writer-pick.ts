import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import type { WriterOption } from '@lab/story-kit';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';

/** Who writes: a provider and one of its models. Both empty is Automatic, the model the assistant is routed to. */
export interface WriterChoice {
  provider: string;
  model: string;
}

export const AUTO: WriterChoice = { provider: '', model: '' };

/**
 * The two combos that choose who writes, drawn from the server's catalog: Provider (Automatic first, then each provider once) and Model (the models of the provider chosen, with what writing with each costs; off while the
 * provider is Automatic). Choosing a provider chooses its default model, else its first. A remote model is marked, not forbidden: the server refuses in its words when the leave to send words away is missing.
 */
@Component({
  selector: 'lab-writer-pick',
  templateUrl: './writer-pick.html',
  styleUrl: './writer-pick.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WriterPick {
  protected readonly t = textsFor(inject(LanguageService).lang);

  /** What the server says can write. */
  readonly options = input<readonly WriterOption[]>([]);
  /** What is chosen now. */
  readonly value = model<WriterChoice>(AUTO);
  /** Whether it can be changed (not while something is being written). */
  readonly enabled = input(true);

  protected readonly providers = computed(() => {
    const seen = new Map<string, string>();
    for (const o of this.options()) if (!seen.has(o.provider)) seen.set(o.provider, o.name);
    return [...seen].map(([id, name]) => ({ id, name }));
  });
  protected readonly models = computed(() => this.options().filter((o) => o.provider === this.value().provider));

  protected chooseProvider(provider: string): void {
    if (!provider) {
      this.value.set(AUTO);
      return;
    }
    const of = this.options().filter((o) => o.provider === provider);
    const first = of.find((o) => o.isDefault) ?? of[0];
    this.value.set({ provider, model: first?.model ?? '' });
  }

  protected chooseModel(model: string): void {
    this.value.set({ provider: this.value().provider, model });
  }
}
