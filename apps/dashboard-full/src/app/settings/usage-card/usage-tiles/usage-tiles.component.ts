import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { UsageStore } from '../usage.store';
import { cost, count, percent, time, usd } from '../usage-format';

/**
 * The figures of the report in one row: what it cost (remote calls only), the tokens, the calls, the time, the errors and, when the text compression service ran, what it saved. A model with no
 * price is a tile of its own that sends to the prices; when every call was local nothing is priced and the note says so.
 */
@Component({
  selector: 'app-usage-tiles',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './usage-tiles.component.html',
  styleUrl: './usage-tiles.component.scss',
})
export class UsageTilesComponent {
  protected readonly store = inject(UsageStore);

  protected readonly report = this.store.report;
  protected readonly totals = computed(() => this.report()?.totals ?? null);
  protected readonly allLocal = this.store.allLocal;
  protected readonly compression = computed(() => this.report()?.compression ?? null);
  protected readonly withoutPrice = computed(() => this.report()?.without_price ?? []);

  protected readonly cost = cost;
  protected readonly count = count;
  protected readonly time = time;
  protected readonly percent = percent;
  protected readonly usd = usd;
}
