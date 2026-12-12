import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { percent, type PieceVerseNote, type VerseBand } from '@lab/animation-core';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { LanguageService } from '../../../../core/language';
import { verseTextsFor } from './texts';

/**
 * The server's advice about a piece whose verse falls on a band its part paints: in words, with one button that puts the verse on the clear band. It is advice: it blocks nothing and the button is
 * only a convenience (the verse's place is also set in the piece's design). The notes are of the saved script, and it says so while the document has changes that are not saved.
 */
@Component({
  selector: 'app-verse-notes',
  imports: [AutoAnimateDirective],
  templateUrl: './verse-notes.html',
  styleUrl: './verse-notes.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VerseNotes {
  readonly notes = input.required<readonly PieceVerseNote[]>();
  /** The document has changes that are not saved: the notes are of the saved script. */
  readonly dirty = input(false);
  readonly locked = input(false);
  /** The person asked to put the verse on this band. */
  readonly move = output<VerseBand>();

  private readonly lang = inject(LanguageService).lang;
  protected readonly t = computed(() => verseTextsFor(this.lang));
  protected readonly percent = percent;

  protected words(n: PieceVerseNote): string {
    const t = this.t();
    return t.piece(t.band[n.band], n.part, percent(n.share), t.band[n.free]);
  }
}
