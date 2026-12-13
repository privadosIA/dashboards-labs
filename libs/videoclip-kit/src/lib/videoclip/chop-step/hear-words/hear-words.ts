import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { minutesOf } from '../../../core/format';
import { LanguageService } from '../../../core/language';
import { textsFor } from '../../../core/texts';
import type { ChopOptions, HearSeparate } from '../../../port/model';
import { VideoclipStore } from '../../videoclip.store';

type Choice = 'auto' | 'yes' | 'no';
const SEPARATE: Record<Choice, HearSeparate> = { auto: 'auto', yes: true, no: false };

/**
 * Hearing the words of the song again, offered when the chop has pieces badged as not sung as written or when its cuts followed the beats because no words were heard.
 * It hears the words of the piece the chop reads them from and then chops again with the choices of the form and the cuts made by hand kept. It only re-times the words, and says so.
 */
@Component({
  selector: 'lab-hear-words',
  imports: [AutoAnimateDirective],
  templateUrl: './hear-words.html',
  styleUrl: './hear-words.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HearWords {
  /** The options the chop is made with again: what the form of the step holds now. */
  readonly options = input.required<ChopOptions>();

  protected readonly store = inject(VideoclipStore);
  protected readonly t = textsFor(inject(LanguageService).lang).chop.hear;
  protected readonly choices: readonly Choice[] = ['auto', 'yes', 'no'];
  protected readonly choice = signal<Choice>('auto');

  protected readonly chop = this.store.chop;
  protected readonly working = computed(() => this.store.busy() === 'hear');
  protected readonly minutes = computed(() => minutesOf(this.chop()?.seconds ?? 0));
  protected readonly beats = computed(() => this.chop()?.cutBy === 'beats');
  /** The offer is for a chop that has something to hear again; the result stays after it worked, even when nothing is badged any more. */
  protected readonly offered = computed(() => this.chop() !== null && (this.store.badged() > 0 || this.beats() || this.store.heard() !== null));
  protected readonly result = this.store.heard;

  protected label(c: Choice): string {
    return this.t.choices[c];
  }

  protected pick(c: Choice): void {
    this.choice.set(c);
  }

  protected hear(): void {
    if (this.working() || this.store.busy() !== null) return;
    this.store.hearWords(SEPARATE[this.choice()], this.options());
  }
}
