import { DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, map, of, switchMap } from 'rxjs';

import { PageSizeStore } from './page-size.store';

/** One page of a list the server pages, and how many items match in all (`X-Total-Count`). */
export interface PageResult<T> {
  readonly items: readonly T[];
  readonly total: number;
}

/** What every paged read carries: the page (`limit`, `offset`), the search (`q`) and the sort, besides the filters of the list. */
export interface PageQuery {
  limit: number;
  offset: number;
  q?: string;
  sort?: string;
}

export interface ServerPagerOptions<T, F extends object, C = undefined> {
  /** The id the page size is remembered under (the same one the `<lab-paged-list>` has). */
  listId: string;
  /** Reads one page. Whatever the filters hold is in the query; the adapter leaves out what is empty. */
  read: (query: PageQuery & F) => Observable<PageResult<T>>;
  /** The filters the list starts with. */
  filters?: F;
  /** The sort the list starts with (`-created_at`, `title`); empty leaves the server's own order. */
  sort?: string;
  /** The page size until the person chooses another (10 by default). */
  initialSize?: number;
  /** How long a typed search waits after the last key before asking (300 ms). */
  searchWaitMs?: number;
  /** Reads the current page again, with no progress bar, every `everyMs` while `when` says some item is still changing (a piece being drawn). */
  refreshWhile?: { when: (items: readonly T[]) => boolean; everyMs: number };
  /**
   * How many items each choice of a filter would show (the number on a chip), read with every page: it gets the same query, and the server answers under the search and the filters but
   * for the one the chips choose. A read that fails keeps the numbers it had: the page is not held back by them.
   */
  counts?: (query: PageQuery & F) => Observable<C>;
}

export type PagerStatus = 'idle' | 'loading' | 'ready' | 'failed';

/**
 * The page a list shows when the server pages it. It keeps the page, the size, the total, the search, the sort and the filters; it sends the search a moment after the last key; it goes back to the first
 * page when the search, the sort or a filter changes; it keeps the previous page on screen while the next is read and only counts the last read; it goes back to the last page that exists when the page
 * it was on is empty (after a deletion); and it keeps the previous page and says why when a read fails. Create it in an injection context with {@link serverPager}, give `<lab-paged-list>` its
 * `items`, `total` and `index`, and send its `(pageChange)` to {@link goTo}.
 */
export class ServerPager<T, F extends object = Record<string, never>, C = undefined> {
  /** The page on screen. */
  readonly items = signal<readonly T[]>([]);
  /** How many items match in all. */
  readonly total = signal(0);
  /** The page shown, from 0. */
  readonly index = signal(0);
  readonly size: ReturnType<typeof signal<number>>;
  /** What is in the search box (the read waits for the person to stop typing). */
  readonly search = signal('');
  readonly sort = signal('');
  readonly filters: ReturnType<typeof signal<F>>;
  readonly status = signal<PagerStatus>('idle');
  /** Why the last read failed, when it did; the previous page stays. */
  readonly failure = signal<unknown>(null);
  /** The first read finished (well or not). */
  readonly loaded = signal(false);
  readonly loading = computed(() => this.status() === 'loading');
  /** What the `counts` option answered for the page on screen (nothing until the first answer, or when there is no such option). */
  readonly counts = signal<C | undefined>(undefined);

  private applied = '';
  private timer: ReturnType<typeof setTimeout> | undefined;
  private refresh: ReturnType<typeof setTimeout> | undefined;
  private readonly trigger = new Subject<boolean>();
  private readonly countsTrigger = new Subject<PageQuery & F>();
  private waiting: (() => void)[] = [];

  constructor(
    private readonly options: ServerPagerOptions<T, F, C>,
    private readonly sizes: PageSizeStore,
    destroyRef: DestroyRef,
  ) {
    this.size = signal(sizes.get(options.listId, options.initialSize ?? 10));
    this.sort.set(options.sort ?? '');
    this.filters = signal<F>(options.filters ?? ({} as F));
    this.trigger
      .pipe(
        switchMap((silent) => {
          if (!silent) this.status.set('loading');
          const query = this.query();
          if (this.options.counts) this.countsTrigger.next(query);
          return this.options.read(query).pipe(
            map((page) => ({ page }) as const),
            catchError((error: unknown) => of({ error } as const)),
          );
        }),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe((answer) => this.arrived(answer));
    this.countsTrigger
      .pipe(
        switchMap((query) => this.options.counts!(query).pipe(catchError(() => of(undefined)))),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe((counts) => {
        if (counts !== undefined) this.counts.set(counts);
      });
    destroyRef.onDestroy(() => {
      clearTimeout(this.timer);
      clearTimeout(this.refresh);
    });
  }

  /** What the server is asked for the page on screen. */
  query(): PageQuery & F {
    return {
      ...this.filters(),
      ...(this.applied ? { q: this.applied } : {}),
      ...(this.sort() ? { sort: this.sort() } : {}),
      limit: this.size(),
      offset: this.index() * this.size(),
    } as PageQuery & F;
  }

  /** Reads the page on screen again (the first read, a retry, or after something was made or deleted); the previous page stays until it arrives. */
  reload(): void {
    clearTimeout(this.refresh);
    this.trigger.next(false);
  }

  /** The person asked for another page or size (the `(pageChange)` of `<lab-paged-list>`). */
  goTo(e: { pageIndex: number; pageSize: number }): void {
    if (e.pageSize !== this.size()) {
      this.size.set(e.pageSize);
      this.sizes.set(this.options.listId, e.pageSize);
    }
    this.index.set(e.pageIndex);
    this.reload();
  }

  /** The search follows what is typed; the server is asked once the person stops, from the first page. */
  setSearch(text: string): void {
    this.search.set(text);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.applied = text.trim();
      this.restart();
    }, this.options.searchWaitMs ?? 300);
  }

  setSort(sort: string): void {
    this.sort.set(sort);
    this.restart();
  }

  /** Changes some filters and starts again from the first page. */
  setFilters(patch: Partial<F>): void {
    this.filters.update((f) => ({ ...f, ...patch }));
    this.restart();
  }

  /** Goes back to the first page and reads it (what a change of filter does). */
  restart(): void {
    this.index.set(0);
    this.reload();
  }

  /** Resolves when the read under way (if any) has answered, well or not; at once when none is. */
  settled(): Promise<void> {
    return this.status() === 'loading' ? new Promise((resolve) => this.waiting.push(resolve)) : Promise.resolve();
  }

  private release(): void {
    const waiting = this.waiting;
    this.waiting = [];
    for (const resolve of waiting) resolve();
  }

  private arrived(answer: { page: PageResult<T> } | { error: unknown }): void {
    this.loaded.set(true);
    if ('error' in answer) {
      this.failure.set(answer.error);
      this.status.set('failed');
      this.release();
      return;
    }
    const { items, total } = answer.page;
    this.failure.set(null);
    this.status.set('ready');
    // a page that no longer exists (the last item of the last page was deleted) goes back to the last one
    const last = Math.max(0, Math.ceil(total / this.size()) - 1);
    if (this.index() > last) {
      this.index.set(last);
      this.total.set(total);
      this.trigger.next(true);
      return;
    }
    this.items.set(items);
    this.total.set(total);
    this.release();
    const keep = this.options.refreshWhile;
    clearTimeout(this.refresh);
    if (keep && keep.when(items)) this.refresh = setTimeout(() => this.trigger.next(true), keep.everyMs);
  }
}

/** Makes a {@link ServerPager} for the component or store that calls it (it needs an injection context). */
export function serverPager<T, F extends object = Record<string, never>, C = undefined>(options: ServerPagerOptions<T, F, C>): ServerPager<T, F, C> {
  return new ServerPager<T, F, C>(options, inject(PageSizeStore), inject(DestroyRef));
}
