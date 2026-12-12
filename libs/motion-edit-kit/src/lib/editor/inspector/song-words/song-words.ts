import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { hasReferenceBreakdownFeature, hasWordTimingFeature, type Catalog, type Reference, type Separate, type SongMap } from '@lab/animation-core';

import { LanguageService } from '../../../core/language';
import { textsFor } from '../../../core/texts';
import { HearDialog } from '../../../shared/hear-dialog/hear-dialog';

/**
 * What the song's words are: where their times came from, how many were heard and how many sit on an attack of the voice, and the two things
 * the server's state allows (hear them again, with the voice separated or not; undo the last word moved by hand), then the piece's reference.
 * All of it is the server's state, not the script's: nothing here goes through the history or waits for Save.
 */
@Component({
  selector: 'app-song-words',
  imports: [HearDialog],
  templateUrl: './song-words.html',
  styleUrl: './song-words.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SongWords {
  readonly songMap = input.required<SongMap>();
  readonly catalog = input.required<Catalog>();
  /** The script was edited, which decides what the dialog says will happen to it. */
  readonly scriptEdited = input(false);
  /** The piece is being drawn or written: nothing can be asked. */
  readonly locked = input(false);
  /** The words are being heard again. */
  readonly hearing = input(false);
  /** A word moved by hand in this session can be moved back. */
  readonly undoable = input(false);
  /** The id of the piece's reference, and the reference when it could be read (`null` while it is, or when it is gone). */
  readonly referenceId = input<string | undefined>(undefined);
  readonly reference = input<Reference | null>(null);
  readonly referenceState = input<'loading' | 'ready' | 'missing'>('ready');
  readonly hear = output<{ readonly separate?: Separate }>();
  readonly undo = output<void>();

  protected readonly t = textsFor(inject(LanguageService).lang).words;
  protected readonly asking = signal(false);
  protected readonly timing = computed(() => hasWordTimingFeature(this.catalog()));
  protected readonly followsReference = computed(() => hasReferenceBreakdownFeature(this.catalog()));
  /** Hearing again is offered when the server times the words, and for words still estimated on a server that does not. */
  protected readonly canHear = computed(() => this.timing() || this.songMap().wordsEstimated);
  protected readonly counts = computed(() => {
    const words = this.songMap().words;
    if (!words.some((w) => w.heard !== undefined)) return null;
    return { heard: words.filter((w) => w.heard === true).length, total: words.length, onAttack: words.filter((w) => w.snapped === 'attack').length };
  });

  protected confirm(choice: { readonly separate?: Separate }): void {
    this.asking.set(false);
    this.hear.emit(choice);
  }
}
