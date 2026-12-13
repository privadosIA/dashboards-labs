import { Injectable, computed, inject, signal } from '@angular/core';
import { serverPager } from '@lab/paged-list';
import { catchError, forkJoin, of, tap } from 'rxjs';

import { UsageGroup, UsagePrice, UsagePrices, UsageQuery, UsageReport } from '../../core/api.models';
import { ApiService } from '../../core/api.service';
import { ShareService } from '../../core/share.service';
import { dayAgo } from './usage-format';

export type UsagePeriod = 'today' | '7d' | '30d' | 'custom';

/** What the person chose. `provider` is `''` (all), `local`, `remote` or the id of a provider. */
export interface UsageFilters {
  period: UsagePeriod;
  /** The first and last day (included) of a custom period. */
  from: string;
  to: string;
  project: string;
  provider: string;
  model: string;
  task: string;
}

export const DEFAULT_FILTERS: UsageFilters = { period: '30d', from: '', to: '', project: '', provider: '', model: '', task: '' };

export const USAGE_TASKS = ['assistant', 'describe_image', 'describe_video', 'quality', 'motion_graphics', 'provider_test', 'other'] as const;

export interface UsageOption {
  id: string;
  label: string;
}

/** The groupings besides the model one (which also gives totals, `without_price` and the compression). */
type Secondary = 'provider' | 'day' | 'task' | 'project';
/** The parts of the card the person can fold. */
export type UsageSection = 'charts' | 'data' | 'prices';

const SECONDARY: readonly Secondary[] = ['provider', 'day', 'task', 'project'];

/**
 * What the language models cost, for the "Costs" section of Settings. Nothing is asked until the card is opened, which the section does on arrival: opening loads the report
 * once (the model grouping, then the other four in parallel, a failing one only leaving its own chart out), and only a change of filter asks again. The options of the
 * selects are what any report has shown, so narrowing the report never takes a choice away.
 */
@Injectable()
export class UsageStore {
  private readonly api = inject(ApiService);
  private readonly share = inject(ShareService);

  readonly filters = signal<UsageFilters>({ ...DEFAULT_FILTERS });
  readonly report = signal<UsageReport | null>(null);
  readonly groups = signal<Record<Secondary, UsageGroup[] | null>>({ provider: null, day: null, task: null, project: null });
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly opened = signal(false);

  readonly projects = signal<string[]>([]);
  readonly providers = signal<UsageOption[]>([]);
  readonly models = signal<string[]>([]);

  readonly prices = signal<UsagePrices | null>(null);
  /** The prices in use, a page at a time (the server pages, searches by model or provider and sorts); `prices` holds the table's date, note and the person's own list of the last page read. */
  readonly pricesPager = serverPager<UsagePrice>({
    listId: 'usage-prices',
    sort: 'model',
    read: (query) => this.api.getUsagePricesPage(query).pipe(tap((page) => this.prices.set(page.prices))),
  });
  readonly pricesFailed = computed(() => this.pricesPager.failure() !== null && !this.pricesPager.loaded());
  /** A model the "No price" tile sent to the prices block: its row is added there, ready to fill. */
  readonly priceFocus = signal<{ model: string; provider?: string; wasClosed?: boolean } | null>(null);
  /** Which sections of the card are open: the charts, the data behind them and the prices. The data and the prices start closed, which keeps the page short. */
  readonly sections = signal<Record<UsageSection, boolean>>({ charts: true, data: false, prices: false });

  readonly exporting = signal(false);
  readonly notice = signal<{ kind: 'info' | 'error'; text: string } | null>(null);

  /** The report asked for with the filters now chosen. */
  readonly query = computed<UsageQuery>(() => {
    const f = this.filters();
    const q: UsageQuery = {};
    if (f.period === 'today') Object.assign(q, { from: dayAgo(0), to: dayAgo(0) });
    else if (f.period === '7d') Object.assign(q, { from: dayAgo(6), to: dayAgo(0) });
    else if (f.period === '30d') Object.assign(q, { from: dayAgo(29), to: dayAgo(0) });
    else {
      if (f.from) q.from = f.from;
      if (f.to) q.to = f.to;
    }
    if (f.project) q.project = f.project;
    if (f.provider === 'local') q.remote = false;
    else if (f.provider === 'remote') q.remote = true;
    else if (f.provider) q.provider = f.provider;
    if (f.model) q.model = f.model;
    if (f.task) q.task = f.task;
    return q;
  });

  /** A custom period whose first day is after its last one: nothing to ask. */
  readonly periodInvalid = computed(() => {
    const f = this.filters();
    return f.period === 'custom' && !!f.from && !!f.to && f.from > f.to;
  });

  /** No call went to a remote provider: everything was free, only tokens, calls and time are worth showing. */
  readonly allLocal = computed(() => this.report()?.all_local === true);

  /** Opens the card and loads the report the first time; opening it again asks nothing. */
  open(): void {
    this.opened.set(true);
    if (!this.report() && !this.loading()) this.load();
  }

  setFilters(patch: Partial<UsageFilters>): void {
    this.filters.update((f) => ({ ...f, ...patch }));
    if (this.opened() && !this.periodInvalid()) this.load();
  }

  private seq = 0;

  /** Asks the model grouping, then the other four in parallel. A newer ask makes an older answer be ignored. */
  load(): void {
    const mine = ++this.seq;
    const q = this.query();
    this.loading.set(true);
    this.failed.set(false);
    this.loadPrices();
    this.api.getUsage({ ...q, group: 'model' }).subscribe({
      next: (report) => {
        if (mine !== this.seq) return;
        this.report.set(report);
        this.remember(report);
        forkJoin(SECONDARY.map((g) => this.api.getUsage({ ...q, group: g }).pipe(catchError(() => of(null))))).subscribe((answers) => {
          if (mine !== this.seq) return;
          const groups = { provider: null, day: null, task: null, project: null } as Record<Secondary, UsageGroup[] | null>;
          SECONDARY.forEach((g, i) => (groups[g] = answers[i]?.groups ?? null));
          this.groups.set(groups);
          this.remember(null, groups);
          this.loading.set(false);
        });
      },
      error: () => {
        if (mine !== this.seq) return;
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  /** Adds what a report showed to the options of the selects (never takes one away). */
  private remember(report: UsageReport | null, groups?: Record<Secondary, UsageGroup[] | null>): void {
    if (report) this.models.update((m) => [...new Set([...m, ...report.groups.map((g) => g.key)])].sort());
    if (groups?.project) this.projects.update((p) => [...new Set([...p, ...groups.project!.map((g) => g.key).filter(Boolean)])].sort());
    if (groups?.provider) {
      this.providers.update((p) => {
        const known = new Map(p.map((o) => [o.id, o]));
        for (const g of groups.provider!) known.set(g.key, { id: g.key, label: g.label ?? known.get(g.key)?.label ?? g.key });
        return [...known.values()].sort((a, b) => a.label.localeCompare(b.label));
      });
    }
  }

  /** The options come from a fresh report again (after forgetting calls, when some of them may be gone). */
  private forgetOptions(): void {
    this.projects.set([]);
    this.providers.set([]);
    this.models.set([]);
  }

  loadPrices(): void {
    this.pricesPager.reload();
  }

  /** Sends the prices the person set (the whole list) and shows what the server keeps. The caller shows a refusal. */
  savePrices(list: UsagePrice[]) {
    return this.api.putUsagePrices(list);
  }

  /** The prices are saved: the table is refreshed and the report asked again, because the unpriced models may now have a cost. */
  pricesSaved(prices: UsagePrices): void {
    this.prices.set(prices);
    this.pricesPager.reload();
    if (this.opened()) this.load();
  }

  recalculate() {
    return this.api.recalculateUsage();
  }

  /** The history changed (recalculated or forgotten): ask again. */
  refresh(forgot = false): void {
    if (forgot) this.forgetOptions();
    this.load();
  }

  forget(before: string) {
    return this.api.forgetUsage(before);
  }

  /** Fetches the CSV of the calls with the filters now chosen and saves it. */
  downloadCsv(): void {
    this.exporting.set(true);
    this.notice.set(null);
    this.api.getUsageCsv(this.query()).subscribe({
      next: (blob) => {
        this.exporting.set(false);
        this.share.saveBlob(blob, 'veritmo-usage.csv');
      },
      error: () => {
        this.exporting.set(false);
        this.notice.set({ kind: 'error', text: $localize`:@@usage.csvFailed:The calls could not be exported.` });
      },
    });
  }

  /** The "No price" tile sends the person to the prices block with that model's row ready to fill. */
  focusPrice(model: string, provider?: string): void {
    const wasClosed = !this.sections().prices;
    this.openSection('prices');
    this.priceFocus.set({ model, provider, wasClosed });
  }

  toggleSection(key: UsageSection): void {
    this.sections.update((s) => ({ ...s, [key]: !s[key] }));
  }

  openSection(key: UsageSection): void {
    if (!this.sections()[key]) this.sections.update((s) => ({ ...s, [key]: true }));
  }
}
