import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { UsagePeriod, UsageStore, USAGE_TASKS } from '../usage.store';
import { taskLabel } from '../usage-format';

/** What narrows the report: the period, the project, the provider, the model and the task. The options come from what the reports showed, never typed. */
@Component({
  selector: 'app-usage-filters',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonToggleModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  templateUrl: './usage-filters.component.html',
  styleUrl: './usage-filters.component.scss',
})
export class UsageFiltersComponent {
  protected readonly store = inject(UsageStore);
  protected readonly tasks = USAGE_TASKS;
  protected readonly taskLabel = taskLabel;

  protected setPeriod(period: UsagePeriod): void {
    this.store.setFilters({ period });
  }

  protected setDay(which: 'from' | 'to', value: string): void {
    this.store.setFilters({ [which]: value });
  }
}
