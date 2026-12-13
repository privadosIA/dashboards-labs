import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { formatSeconds } from '../../../core/format';
import { LanguageService } from '../../../core/language';
import { textsFor } from '../../../core/texts';
import { sentenceOf, whatOf, type HistoryEntry } from '../../chop-history';
import { VideoclipStore } from '../../videoclip.store';

/**
 * What the hand edits of the cuts did and the way back: the sentence that says what the last step was and what the pieces are now, the prompts the server dropped, *Undo* and *Redo* with
 * what each one will do, and the limit (the cuts come back, the prompts do not). The window *Adjust this piece* and the Chop step both show it; the window shows its own refusals, so it asks
 * not to repeat them.
 */
@Component({
  selector: 'lab-chop-history',
  templateUrl: './chop-history.html',
  styleUrl: './chop-history.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChopHistory {
  /** In the window: it says that the song has prompts (before the edit) and leaves the refusals to the window. */
  readonly inWindow = input(false);

  protected readonly store = inject(VideoclipStore);
  protected readonly t = textsFor(inject(LanguageService).lang).chop.adjust.history;
  protected readonly undoStep = this.store.nextUndo;
  protected readonly redoStep = this.store.nextRedo;
  protected readonly working = computed(() => this.store.busy() !== null);
  protected readonly sentence = computed(() => {
    const step = this.store.lastStep();
    return step ? sentenceOf(step, this.store.chop(), this.t, formatSeconds) : null;
  });
  protected readonly hasPrompts = computed(() => this.store.direction().prompts.length > 0);

  protected what(entry: HistoryEntry): string {
    return whatOf(entry, this.t);
  }

  protected undo(): void {
    this.store.undoChop();
  }

  protected redo(): void {
    this.store.redoChop();
  }
}
