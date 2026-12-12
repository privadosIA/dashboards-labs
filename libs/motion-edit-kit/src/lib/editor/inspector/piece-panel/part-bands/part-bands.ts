import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { percent, type PartBands, type VerseBand } from '@lab/animation-core';

import { LanguageService } from '../../../../core/language';
import { verseTextsFor } from '../verse-notes/texts';

const ORDER: readonly VerseBand[] = ['top', 'center', 'bottom'];

/** Where a part paints: three small bars, one for each third of the frame, a bar's length being the share of that third the part fills, with the values as text. Nothing for a part nobody measured. */
@Component({
  selector: 'app-part-bands',
  templateUrl: './part-bands.html',
  styleUrl: './part-bands.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PartBandsView {
  readonly bands = input<PartBands | undefined>(undefined);

  private readonly lang = inject(LanguageService).lang;
  protected readonly t = computed(() => verseTextsFor(this.lang).bars);
  protected readonly rows = computed(() => {
    const b = this.bands();
    if (!b) return [];
    return ORDER.map((band) => ({ band, label: this.t().label[band], percent: percent(b[band]), text: this.t().value(this.t().label[band], percent(b[band])) }));
  });
  protected readonly summary = computed(() => this.rows().map((r) => r.text).join(' · '));
}
