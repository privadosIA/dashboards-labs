import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, ElementRef, LOCALE_ID, computed, effect, inject, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { AutoAnimateDirective } from '@lab/motion-ui';
import { PagedList, PageSizeStore } from '@lab/paged-list';

import { UsagePrice } from '../../../core/api.models';
import { openConfirm } from '../../../shared/confirm-dialog/confirm-dialog.component';
import { UsageStore } from '../usage.store';
import { count } from '../usage-format';

/** One line of the table: the numbers are what is typed, so an empty or wrong one can be told apart from 0. */
interface PriceRow {
  id: number;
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

/** The id of the list for `PageSizeStore`: the size the person chose is kept for the session. */
const LIST_ID = 'usage-prices';
const FIRST_SIZE = 10;

/**
 * The prices a remote call is costed with, in USD per million tokens: the table in use with its date, the person's own prices over the ones that ship, and a button that
 * computes the history again. Saving sends the person's own list whole (the server replaces it); the server's reason for a 400 is shown as it wrote it.
 * The table is drawn ten rows at a time like the other lists (`lab-paged-list` in its host-owned mode): the component keeps the page, so a row that is added, or that the
 * "No price" tile asks for, is shown by moving to its page.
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
  private readonly dialog = inject(MatDialog);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly rows = signal<PriceRow[]>([]);
  protected readonly dirty = signal(false);
  protected readonly saving = signal(false);
  protected readonly recalculating = signal(false);
  /** The server's reason for refusing the prices, or what was wrong before sending. */
  protected readonly error = signal<string | null>(null);
  protected readonly prices = this.store.prices;
  protected readonly allLocal = this.store.allLocal;
  protected readonly count = count;
  private nextId = 1;
  protected readonly listId = LIST_ID;
  protected readonly lang = inject(LOCALE_ID).startsWith('es') ? 'es' : 'en';
  private readonly sizes = inject(PageSizeStore);
  private readonly pageSize = signal(this.sizes.get(LIST_ID, FIRST_SIZE));
  private readonly requestedPage = signal(0);
  /** The page shown: the one asked for, or the last one when the rows shrank under it (a price removed). */
  protected readonly pageIndex = computed(() => Math.min(this.requestedPage(), Math.max(0, Math.ceil(this.rows().length / this.pageSize()) - 1)));
  /** The rows of the page shown. */
  protected readonly page = computed(() => this.rows().slice(this.pageIndex() * this.pageSize(), (this.pageIndex() + 1) * this.pageSize()));

  /** Why the rows cannot be sent yet, in the person's words; null when they can. */
  protected readonly invalid = computed(() => {
    const seen = new Set<string>();
    for (const r of this.rows().filter((x) => x.custom)) {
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

  constructor() {
    // The table in use is the server's: when it changes (opened, saved), the rows are drawn again from it.
    effect(() => {
      const p = this.store.prices();
      if (!p) return;
      untracked(() => {
        this.rows.set(p.effective.map((x) => this.rowOf(x)));
        this.dirty.set(false);
      });
    });
    // The "No price" tile sends the person here with the model's row ready to fill.
    effect(() => {
      const focus = this.store.priceFocus();
      if (!focus || !this.store.prices()) return;
      untracked(() => {
        const row = this.rows().find((r) => r.model === focus.model && (!focus.provider || !r.provider || r.provider === focus.provider));
        if (row) {
          this.showRow(row.id);
        } else {
          const id = this.nextId++;
          this.rows.update((list) => [...list, { id, model: focus.model, provider: focus.provider, input: '', cached: '', output: '', custom: true, fresh: !focus.model }]);
          this.dirty.set(true);
          this.showRow(id);
        }
        this.store.priceFocus.set(null);
        // A section that was folded takes a moment to open: the row is looked for once it has its place.
        const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        setTimeout(() => {
          // the page may be gone when the timer fires (a test that ended, a closed tab): nothing to scroll to then
          if (!globalThis.CSS) return;
          const reduce = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          this.host.nativeElement.scrollIntoView?.({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
          this.host.nativeElement.querySelector<HTMLInputElement>(`[data-model="${CSS.escape(focus.model)}"] input`)?.focus();
        }, focus.wasClosed && !reducedMotion ? SECTION_OPENING_MS : 0);
      });
    });
  }

  private rowOf(p: UsagePrice): PriceRow {
    const then = p.then ? [p.then.input, p.then.output].filter((n) => n !== undefined).join(' / ') : '';
    return {
      id: this.nextId++, model: p.model, provider: p.provider, input: String(p.input), cached: p.cached_input ? String(p.cached_input) : '', output: String(p.output), custom: p.custom === true,
      ...(p.until && p.then ? { intro: { until: p.until, then } } : {}),
    };
  }

  protected edit(row: PriceRow, patch: Partial<PriceRow>): void {
    this.rows.update((list) => list.map((r) => (r.id === row.id ? { ...r, ...patch, custom: true } : r)));
    this.dirty.set(true);
    this.error.set(null);
  }

  protected add(): void {
    const id = this.nextId++;
    this.rows.update((list) => [...list, { id, model: '', input: '', cached: '', output: '', custom: true, fresh: true }]);
    this.dirty.set(true);
    this.showRow(id);
  }

  /** The person asked for another page or size in the paginator. */
  protected goTo(e: { pageIndex: number; pageSize: number }): void {
    this.pageSize.set(e.pageSize);
    this.requestedPage.set(e.pageIndex);
  }

  /** Moves to the page that holds a row, so that a row just added, or the one a tile points at, is on screen. */
  private showRow(id: number): void {
    const at = this.rows().findIndex((r) => r.id === id);
    if (at >= 0) this.requestedPage.set(Math.floor(at / this.pageSize()));
  }

  protected remove(row: PriceRow): void {
    this.rows.update((list) => list.filter((r) => r.id !== row.id));
    this.dirty.set(true);
    this.error.set(null);
  }

  protected save(): void {
    if (this.invalid() || this.saving()) return;
    const list: UsagePrice[] = this.rows()
      .filter((r) => r.custom)
      .map((r) => ({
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
    openConfirm(this.dialog, {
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
