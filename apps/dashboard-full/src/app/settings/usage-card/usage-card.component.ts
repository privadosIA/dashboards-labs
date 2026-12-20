import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { PanelComponent } from '../../shared/panel/panel.component';
import { UsageChartsComponent } from './usage-charts/usage-charts.component';
import { UsageFiltersComponent } from './usage-filters/usage-filters.component';
import { UsageSectionComponent } from './usage-section/usage-section.component';
import { UsageForgetComponent } from './usage-forget/usage-forget.component';
import { UsagePricesComponent } from './usage-prices/usage-prices.component';
import { UsageTablesComponent } from './usage-tables/usage-tables.component';
import { UsageTilesComponent } from './usage-tiles/usage-tiles.component';
import { UsageStore } from './usage.store';

/**
 * What the language models cost: the whole of the Costs section of Settings. The card opens on arrival (going to the section is the person's choice, so nothing waits behind a
 * button) and the report is read once. Everything under the header (filters, figures, charts, tables, prices, export and forgetting) lives in its own folder and reads the store this card provides.
 */
@Component({
  selector: 'app-usage-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PanelComponent, MatButtonModule, MatIconModule, MatProgressBarModule, AutoAnimateDirective,
    UsageFiltersComponent, UsageSectionComponent, UsageTilesComponent, UsageChartsComponent, UsageTablesComponent, UsagePricesComponent, UsageForgetComponent,
  ],
  providers: [UsageStore],
  templateUrl: './usage-card.component.html',
  styleUrl: './usage-card.component.scss',
})
export class UsageCardComponent implements OnInit {
  protected readonly store = inject(UsageStore);

  ngOnInit(): void {
    this.store.open();
  }
}
