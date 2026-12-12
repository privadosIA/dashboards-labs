import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';

/** The pieces of a script the fixed rule wrote that still use a part it chose, and that scenes of their own can be written for them. Nothing when the server said none. */
@Component({
  selector: 'app-fallback-note',
  templateUrl: './fallback-note.html',
  styleUrl: './fallback-note.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FallbackNote {
  /** The ids of the script pieces, as the server says them; absent or empty draws nothing. */
  readonly pieces = input<readonly string[] | undefined>(undefined);

  protected readonly t = textsFor(inject(LanguageService).lang).notes;
  protected readonly names = computed(() => (this.pieces() ?? []).join(', '));
}
