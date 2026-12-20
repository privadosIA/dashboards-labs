import { Injectable, computed, inject, signal } from '@angular/core';
import { PAGE_SIZE_OPTIONS, PageSizeStore, serverPager } from '@lab/paged-list';
import { firstValueFrom, map } from 'rxjs';

import { LanguageService } from '../core/language';
import { MODEL_LIBRARY_OPTIONS } from '../core/options';
import { reasonOf } from '../core/reason';
import { textsFor } from '../core/texts';
import { type CatalogPage, type CatalogQuery, LibraryFailed, MODEL_LIBRARY_PORT, type LibraryModel, type ModelPack } from '../port';

export const PAGE_SIZE = 10;
/** The id the catalog's page size is remembered under, as every paged list does. */
export const CATALOG_LIST_ID = 'models3d-catalog';

/** What narrows the catalog: everything of the query but the page. */
type CatalogFilters = Omit<CatalogQuery, 'limit' | 'offset'>;

/** The catalog of the installed packs, one page at a time, with the filters the server takes. The shared pager keeps the page: only the newest answer is kept, so a fast typist never sees an old page. */
@Injectable()
export class CatalogStore {
  private readonly port = inject(MODEL_LIBRARY_PORT);
  private readonly t = textsFor(inject(LanguageService).lang);
  private readonly sizes = inject(PageSizeStore);
  private readonly given = inject(MODEL_LIBRARY_OPTIONS, { optional: true })?.pageSize;
  /** The sizes the paginator offers: the shared ones, and the host's own when it asked for another. */
  readonly sizeOptions: readonly number[] = this.given && !PAGE_SIZE_OPTIONS.includes(this.given) ? [this.given, ...PAGE_SIZE_OPTIONS].sort((a, b) => a - b) : PAGE_SIZE_OPTIONS;

  private readonly pager = serverPager<LibraryModel, CatalogFilters>({
    listId: CATALOG_LIST_ID,
    initialSize: this.initialSize(),
    read: (q) => this.port.catalog(q).pipe(map((page: CatalogPage) => ({ items: page.models, total: page.total }))),
  });

  /** The page size: the one the person chose in this session, the host's, or the shared default. */
  readonly size = this.pager.size;
  /** What the catalog is asked for: the filters and the page on screen. */
  readonly query = computed<CatalogQuery>(() => ({ ...this.pager.filters(), limit: this.pager.size(), offset: this.pager.index() * this.pager.size() }));
  readonly page = computed<CatalogPage>(() => ({ models: this.pager.items(), total: this.pager.total() }));
  readonly packs = signal<readonly ModelPack[]>([]);
  readonly status = signal<'loading' | 'ready' | 'unavailable' | 'error'>('loading');
  readonly error = signal('');

  /** The packs with models in them, for the filter. */
  readonly installed = computed(() => this.packs().filter((p) => p.state === 'installed'));
  readonly tags = computed(() => [...new Set(this.installed().flatMap((p) => p.tags))].sort());
  readonly offset = computed(() => this.query().offset ?? 0);
  /** The page the paginator shows, from 0. */
  readonly pageIndex = this.pager.index;

  /** Reads the packs (for the filters) and the page again. */
  async reload(): Promise<void> {
    try {
      this.packs.set(await firstValueFrom(this.port.packs()));
    } catch (e) {
      this.fail(e);
      return;
    }
    await this.fetch(() => this.pager.reload());
  }

  /** Changes the filters; a change of filter starts again at the first page, a change of page keeps them. */
  async set(patch: Partial<CatalogQuery>): Promise<void> {
    const { limit, offset, ...filters } = patch;
    if (limit !== undefined || offset !== undefined) {
      const size = limit ?? this.pager.size();
      return this.go({ pageIndex: Math.floor((offset ?? 0) / size), pageSize: size });
    }
    await this.fetch(() => this.pager.setFilters(filters));
  }

  /** The person asked for another page or another size (the paginator's event); the size is remembered for the session. */
  go(e: { pageIndex: number; pageSize: number }): Promise<void> {
    return this.fetch(() => this.pager.goTo(e));
  }

  private initialSize(): number {
    // a size the host asked for is the list's too: the paginator reads the same store to know which one is chosen
    if (this.given) this.sizes.set(CATALOG_LIST_ID, this.given);
    return this.sizes.get(CATALOG_LIST_ID, PAGE_SIZE);
  }

  /** Does what asks for a page and says how it went when the newest read answers. */
  private async fetch(ask: () => void): Promise<void> {
    ask();
    await this.pager.settled();
    if (this.pager.status() === 'failed') this.fail(this.pager.failure());
    else {
      this.status.set('ready');
      this.error.set('');
    }
  }

  private fail(e: unknown): void {
    this.status.set(e instanceof LibraryFailed && (e.status === 404 || e.status === 501) ? 'unavailable' : 'error');
    this.error.set(reasonOf(e, this.t));
  }
}
