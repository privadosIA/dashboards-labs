import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, ElementRef, LOCALE_ID, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmService } from '@lab/confirm-ui';
import { MatIconModule } from '@angular/material/icon';
import { AutoAnimateDirective } from '@lab/motion-ui';
import { PagedList } from '@lab/paged-list';

import { UsagePrice } from '../../../core/api.models';
import { ApiService } from '../../../core/api.service';
import { openConfirm } from '../../../shared/confirm/open-confirm';
import { UsageStore } from '../usage.store';
import { count } from '../usage-format';

/** One line of the table: the numbers are what is typed, so an empty or wrong one can be told apart from 0. */
interface PriceRow {
  /** What tells the row apart: `provider/model` for a price of the server, `new-N` for one added by hand. */
  id: string;
  model: string;
  provider?: string;
  input: string;
  cached: string;
  output: string;
  /** The person's own price: sent on save. A shipped one becomes theirs as soon as it is edited. */
  custom: boolean;
  /** A row added by hand: its model can still be typed. */
  fresh?: boolean;
  /** An introductory price the program ships: until when, and what it becomes. */
  intro?: { until: string; then: string };
}

const MAX = 10_000;
/** How long a folded section takes to open (see `usage-section`): scrolling to a row waits for it. */
const SECTION_OPENING_MS = 320;

const keyOf = (p: { provider?: string; model: string }): string => `${p.provider ?? ''}/${p.model}`;

/**
 * The prices a remote call is costed with, in USD per million tokens: the table in use with its date, the person's own prices over the ones that ship, and a button that
 * computes the history again. Saving sends the person's own list whole (the server replaces it); the server's reason for a 400 is shown as it wrote it.
 * The table is a page of the server's list (it pages, searches by model or provider and sorts): the page comes with the person's own list whole, so what is edited, removed or added on one
 * page is kept while the person moves to another and is sent together. The rows added by hand are drawn above the page, whichever page it is.
 */
@Component({
  selector: 'app-usage-prices',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, AutoAnimateDirective, PagedList],
  templateUrl: './usage-prices.component.html',
  styleUrl: './usage-prices.component.scss',
})
export class UsagePricesComponent {
  protected readonly store = inject(UsageStore);
  private readonly api = inject(ApiService);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly pager = this.store.pricesPager;
  /** The person's own prices as they are being edited, by `provider/model`: what the server holds, with the changes made on any page. */
  private readonly own = signal<ReadonlyMap<string, PriceRow>>(new Map());
  /** The prices of the page the person removed, hidden until saved. */
  private readonly removed = signal<ReadonlySet<string>>(new Set());
  /** The rows added by hand, not saved yet. */
  protected readonly added = signal<PriceRow[]>([]);
  protected readonly dirty = signal(false);
  protected readonly saving = signal(false);
  protected readonly recalculating = signal(false);
  /** The server's reason for refusing the prices, or what was wrong before sending. */
  protected readonly error = signal<string | null>(null);
  protected readonly prices = this.store.prices;
  protected readonly count = count;
  private nextId = 1;
  protected readonly lang = inject(LOCALE_ID).startsWith('es') ? 'es' : 'en';

  /** The rows drawn: the ones added by hand, then the page of the server with what the person changed over it. */
  protected readonly rows = computed<PriceRow[]>(() => {
    const own = this.own();
    const removed = this.removed();
    const page = this.pager.items().filter((p) => !removed.has(keyOf(p))).map((p) => own.get(keyOf(p)) ?? this.rowOf(p));
    return [...this.added(), ...page];
  });

  /** Why the rows cannot be sent yet, in the person's words; null when they can. */
  protected readonly invalid = computed(() => {
    const seen = new Set<string>();
    for (const r of this.toSend()) {
      if (!r.model.trim()) return $localize`:@@usage.prices.noModel:Every price needs the name of its model.`;
      const fields = [
        { text: r.input, label: $localize`:@@usage.prices.input:Input`, required: true },
        { text: r.output, label: $localize`:@@usage.prices.output:Output`, required: true },
        { text: r.cached, label: $localize`:@@usage.prices.cached:Cached input`, required: false },
      ];
      for (const { text, label, required } of fields) {
        if (text.trim() === '' && required) return $localize`:@@usage.prices.missing:${r.model}:model:: the ${label}:field: price is missing.`;
        if (text.trim() !== '' && !(Number(text) >= 0 && Number(text) <= MAX)) return $localize`:@@usage.prices.range:${r.model}:model:: the ${label}:field: price has to be a number from 0 to ${MAX}:max:.`;
      }
      const id = `${r.provider ?? ''}/${r.model.trim()}`;
      if (seen.has(id)) return $localize`:@@usage.prices.twice:${r.model}:model: is twice in the list.`;
      seen.add(id);
    }
    return null;
  });

  /** The person's own prices as they would be sent: the ones the server holds that were not removed, the ones edited, and the ones added. */
  private toSend(): PriceRow[] {
    const removed = this.removed();
    return [...[...this.own()].filter(([key]) => !removed.has(key)).map(([, row]) => row), ...this.added()];
  }

  constructor() {
    // The person's own list is the server's until something is changed: when a page is read (opened, saved), it is taken from it.
    effect(() => {
      const p = this.store.prices();
      if (!p) return;
      untracked(() => {
        if (this.dirty()) return;
        this.own.set(new Map(p.overrides.map((o) => [keyOf(o), { ...this.rowOf(o), custom: true }])));
        this.removed.set(new Set());
        this.added.set([]);
      });
    });
    // The "No price" tile sends the person here with the model's row ready to fill.
    effect(() => {
      const focus = this.store.priceFocus();
      if (!focus || !this.store.prices()) return;
      untracked(() => {
        this.store.priceFocus.set(null);
        void this.showModel(focus);
      });
    });
  }

  /** Shows the row of a model: the page that has it (the search is the model, so the person sees why), or a row of its own to fill when the server has no price for it. */
  private async showModel(focus: { model: string; provider?: string; wasClosed?: boolean }): Promise<void> {
    const already = this.own().has(keyOf(focus)) || this.added().some((r) => r.model === focus.model);
    let known = already;
    if (!known) {
      try {
        const found = await firstValueFrom(this.api.getUsagePricesPage({ limit: 10, offset: 0, q: focus.model }));
        known = found.items.some((p) => p.model === focus.model && (!focus.provider || !p.provider || p.provider === focus.provider));
      } catch {
        known = false;
      }
    }
    if (known) {
      this.search.set(focus.model);
      this.pager.setSearch(focus.model);
    } else {
      this.add(focus.model, focus.provider);
    }
    // A section that was folded takes a moment to open: the row is looked for once it has its place.
    const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => {
      // the page may be gone when the timer fires (a test that ended, a closed tab): nothing to scroll to then
      if (!globalThis.CSS) return;
      const reduce = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      this.host.nativeElement.scrollIntoView?.({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
      this.host.nativeElement.querySelector<HTMLInputElement>(`[data-model="${CSS.escape(focus.model)}"] input`)?.focus();
    }, focus.wasClosed && !reducedMotion ? SECTION_OPENING_MS : 0);
  }

  /** What is typed in the search box (the pager sends it a moment after the last key). */
  protected readonly search = signal('');

  protected find(text: string): void {
    this.search.set(text);
    this.pager.setSearch(text);
  }

  private rowOf(p: UsagePrice): PriceRow {
    const then = p.then ? [p.then.input, p.then.output].filter((n) => n !== undefined).join(' / ') : '';
    return {
      id: keyOf(p), model: p.model, provider: p.provider, input: String(p.input), cached: p.cached_input ? String(p.cached_input) : '', output: String(p.output), custom: p.custom === true,
      ...(p.until && p.then ? { intro: { until: p.until, then } } : {}),
    };
  }

  protected edit(row: PriceRow, patch: Partial<PriceRow>): void {
    const next = { ...row, ...patch, custom: true };
    if (row.fresh) this.added.update((list) => list.map((r) => (r.id === row.id ? next : r)));
    else this.own.update((m) => new Map(m).set(row.id, next));
    this.dirty.set(true);
    this.error.set(null);
  }

  protected add(model = '', provider?: string): void {
    const id = `new-${this.nextId++}`;
    this.added.update((list) => [{ id, model, ...(provider ? { provider } : {}), input: '', cached: '', output: '', custom: true, fresh: true }, ...list]);
    this.dirty.set(true);
    if (this.pager.index() !== 0) this.pager.goTo({ pageIndex: 0, pageSize: this.pager.size() });
  }

  protected remove(row: PriceRow): void {
    if (row.fresh) this.added.update((list) => list.filter((r) => r.id !== row.id));
    else {
      this.own.update((m) => {
        const next = new Map(m);
        next.delete(row.id);
        return next;
      });
      this.removed.update((s) => new Set(s).add(row.id));
    }
    this.dirty.set(true);
    this.error.set(null);
  }

  protected save(): void {
    if (this.invalid() || this.saving()) return;
    const list: UsagePrice[] = this.toSend().map((r) => ({
      model: r.model.trim(),
      ...(r.provider ? { provider: r.provider } : {}),
      input: Number(r.input),
      ...(r.cached.trim() !== '' ? { cached_input: Number(r.cached) } : {}),
      output: Number(r.output),
    }));
    this.saving.set(true);
    this.error.set(null);
    this.store.savePrices(list).subscribe({
      next: (p) => {
        this.saving.set(false);
        this.dirty.set(false);
        this.store.pricesSaved(p);
        this.store.notice.set({ kind: 'info', text: $localize`:@@usage.prices.saved:The prices were saved. The calls already recorded keep their cost until you recalculate the history.` });
      },
      error: (e: HttpErrorResponse) => {
        this.saving.set(false);
        this.error.set(e.error?.error?.message ?? $localize`:@@usage.prices.saveFailed:The prices could not be saved.`);
      },
    });
  }

  protected recalculate(): void {
    openConfirm(this.confirm, {
      title: $localize`:@@usage.recalc.title:Recalculate the history`,
      message: $localize`:@@usage.recalc.message:Changing a price does not rewrite the costs already recorded. This computes the cost of the remote calls again at the prices now in use, for the ones whose cost came from the price table or had none. The cost a provider itself reported is never changed.`,
      confirmLabel: $localize`:@@usage.recalc.confirm:Recalculate`,
    }).subscribe((yes) => {
      if (!yes) return;
      this.recalculating.set(true);
      this.store.recalculate().subscribe({
        next: ({ recalculated }) => {
          this.recalculating.set(false);
          this.store.notice.set({ kind: 'info', text: $localize`:@@usage.recalc.done:${recalculated}:count: calls changed their cost.` });
          this.store.refresh();
        },
        error: () => {
          this.recalculating.set(false);
          this.store.notice.set({ kind: 'error', text: $localize`:@@usage.recalc.failed:The history could not be recalculated.` });
        },
      });
    });
  }
}
