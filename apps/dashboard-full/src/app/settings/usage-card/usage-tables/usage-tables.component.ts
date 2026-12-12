import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

import { UsageGroup } from '../../../core/api.models';
import { UsageStore } from '../usage.store';
import { cost, count, percent, resultLabel, taskLabel, time } from '../usage-format';

interface UsageTable {
  id: 'provider' | 'model' | 'task' | 'project';
  title: string;
  /** What the first column holds. */
  first: string;
  rows: (UsageGroup & { name: string })[];
}

/**
 * The same figures as the charts, as tables: per provider, model, task and project, with calls, tokens, cost, time and errors; and, when the text compression service ran, what it shrank by
 * engine and by result. A cost that is null says "No price"; with every call local the cost column is not there at all.
 */
@Component({
  selector: 'app-usage-tables',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  templateUrl: './usage-tables.component.html',
  styleUrl: './usage-tables.component.scss',
})
export class UsageTablesComponent {
  private readonly store = inject(UsageStore);

  protected readonly allLocal = this.store.allLocal;
  protected readonly compression = computed(() => this.store.report()?.compression ?? null);
  protected readonly cost = cost;
  protected readonly count = count;
  protected readonly time = time;
  protected readonly percent = percent;
  protected readonly resultLabel = resultLabel;

  protected readonly tables = computed<UsageTable[]>(() => {
    const groups = this.store.groups();
    const named = (list: UsageGroup[] | null, name: (g: UsageGroup) => string) => (list ?? []).map((g) => ({ ...g, name: name(g) }));
    const out: UsageTable[] = [];
    if (groups.provider) out.push({ id: 'provider', title: $localize`:@@usage.table.provider:Per provider`, first: $localize`:@@usage.col.provider:Provider`, rows: named(groups.provider, (g) => g.label ?? g.key) });
    out.push({ id: 'model', title: $localize`:@@usage.table.model:Per model`, first: $localize`:@@usage.col.model:Model`, rows: named(this.store.report()?.groups ?? [], (g) => g.key) });
    if (groups.task) out.push({ id: 'task', title: $localize`:@@usage.table.task:Per task`, first: $localize`:@@usage.col.task:Task`, rows: named(groups.task, (g) => taskLabel(g.key)) });
    if (groups.project) out.push({ id: 'project', title: $localize`:@@usage.table.project:Per project`, first: $localize`:@@usage.col.project:Project`, rows: named(groups.project, (g) => g.key || $localize`:@@usage.noProject:(no project)`) });
    return out;
  });
}
