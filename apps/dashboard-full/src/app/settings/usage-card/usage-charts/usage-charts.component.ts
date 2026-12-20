import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { UsageGroup } from '../../../core/api.models';
import { BarChartComponent, BarDatum } from '../../../shared/charts/bar-chart/bar-chart.component';
import { fmtSeconds } from '../../../shared/charts/chart-math';
import { UsageStore } from '../usage.store';
import { cost, count, resultLabel, taskLabel, usd } from '../usage-format';

/** The most bars a chart draws; the tables of the section under it carry every row. */
const TOP = 8;

/**
 * Where it goes, as charts: the cost and the tokens per provider, per model and per project, the calls per day and the time per task and, when the compression service ran, the
 * tokens it saved per engine and the texts per result. They are drawn dense, three or four to a row. Each one is the table's figures drawn (the tables carry the same ones). A cost that is null is not a bar of length 0: it is left out of the chart and named under it as "No price".
 */
@Component({
  selector: 'app-usage-charts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BarChartComponent],
  templateUrl: './usage-charts.component.html',
  styleUrl: './usage-charts.component.scss',
})
export class UsageChartsComponent {
  private readonly store = inject(UsageStore);

  protected readonly allLocal = this.store.allLocal;
  protected readonly usd = usd;
  protected readonly count = count;
  protected readonly seconds = fmtSeconds;

  private readonly models = computed(() => this.store.report()?.groups ?? []);
  private readonly providers = computed(() => this.store.groups().provider);
  private readonly days = computed(() => this.store.groups().day);
  private readonly tasks = computed(() => this.store.groups().task);
  private readonly projects = computed(() => this.store.groups().project);
  private readonly compression = computed(() => this.store.report()?.compression ?? null);

  private bars(groups: UsageGroup[] | null, value: (g: UsageGroup) => number, label: (g: UsageGroup) => string = (g) => g.label ?? g.key): BarDatum[] {
    return [...(groups ?? [])]
      .map((g) => ({ label: label(g), value: value(g), detail: `${count(g.calls)} ${$localize`:@@usage.callsShort:calls`}` }))
      .sort((a, b) => b.value - a.value)
      .slice(0, TOP);
  }

  protected readonly costByModel = computed(() => this.bars(this.models().filter((g) => g.cost_usd !== null), (g) => g.cost_usd ?? 0));
  protected readonly costByProvider = computed(() => this.bars((this.providers() ?? []).filter((g) => g.cost_usd !== null), (g) => g.cost_usd ?? 0));
  protected readonly costByProject = computed(() => this.bars((this.projects() ?? []).filter((g) => g.cost_usd !== null), (g) => g.cost_usd ?? 0, (g) => this.projectName(g)));
  protected readonly tokensByProject = computed(() => this.bars(this.projects(), (g) => g.tokens_in + g.tokens_out, (g) => this.projectName(g)));
  protected readonly tokensByModel = computed(() => this.bars(this.models(), (g) => g.tokens_in + g.tokens_out));
  protected readonly tokensByProvider = computed(() => this.bars(this.providers(), (g) => g.tokens_in + g.tokens_out));
  protected readonly callsByDay = computed(() => (this.days() ?? []).map((g) => ({ label: g.key.slice(5), value: g.calls, detail: `${g.key} · ${cost(g.cost_usd)}` })));
  protected readonly timeByTask = computed(() => this.bars(this.tasks(), (g) => g.duration_ms / 1000, (g) => taskLabel(g.key)));

  /** Tokens the compression saved per engine, and the texts it handled per result; absent when it did not run. */
  protected readonly savedByEngine = computed(() => (this.compression()?.by_engine ?? []).map((e) => ({ label: e.key, value: e.tokens_saved, detail: `${count(e.count)} ${$localize`:@@usage.textsShort:texts`}` })));
  protected readonly textsByResult = computed(() => (this.compression()?.by_result ?? []).map((r) => ({ label: resultLabel(r.key), value: r.count, detail: `${count(r.tokens_saved)} ${$localize`:@@usage.tokensSavedShort:tokens saved`}` })));
  protected readonly compressionRan = computed(() => (this.compression()?.count ?? 0) > 0);

  private projectName(g: UsageGroup): string {
    return g.key || $localize`:@@usage.noProject:(no project)`;
  }

  /** The models and providers whose cost is null: named under the cost chart because no bar can say "No price". */
  protected readonly unpricedModels = computed(() => this.models().filter((g) => g.cost_usd === null).map((g) => g.key));
  protected readonly unpricedProviders = computed(() => (this.providers() ?? []).filter((g) => g.cost_usd === null).map((g) => g.label ?? g.key));
  protected readonly daysFailed = computed(() => this.days() === null);
  protected readonly providersFailed = computed(() => this.providers() === null);
  protected readonly tasksFailed = computed(() => this.tasks() === null);
  protected readonly projectsFailed = computed(() => this.projects() === null);
}
