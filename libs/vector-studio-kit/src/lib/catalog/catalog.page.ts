import { BusyService } from '@lab/busy-ui';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { AnimationFailure, ANIMATION, type PartText } from '@lab/music-motion';
import { PagedList, serverPager } from '@lab/paged-list';
import { fromPart, toSvg } from '@lab/vector-editor';
import { catchError, forkJoin, map, of, switchMap, take, type Observable } from 'rxjs';

import { Handoff } from '../core/handoff';
import { VECTOR_STUDIO_BASE } from '../core/options';
import { LanguageService } from '../core/language';
import { textsFor } from '../core/texts';
import { PartCard, type CatalogItem } from './part-card/part-card';

type View = 'loading' | 'ready' | 'offline';

/** A still SVG as an address an `<img>` can show: nothing in it runs there. */
const thumbnail = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/**
 * The vector parts of the user's on the connected server, a page of the user's vector parts at a time (the server filters them with `kind=vector`: the mark is the `data-vector-model` script inside the fragment, and the total counts only them): the text of each part of the page is read and the part is kept when its model can be opened (the server does not validate it), so a page can still show a card less for a model that cannot be opened. Open puts the part in the editor, Delete removes it from the catalog
 * (with the server's reason and Delete anyway when pieces use it). Without a server it says so.
 */
@Component({
  selector: 'app-catalog-page',
  imports: [PagedList, PartCard],
  templateUrl: './catalog.page.html',
  styleUrl: './catalog.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogPage {
  private readonly port = inject(ANIMATION);
  private readonly blocking = inject(BusyService);
  private readonly router = inject(Router);
  private readonly base = inject(VECTOR_STUDIO_BASE);
  private readonly handoff = inject(Handoff);
  private readonly destroyed = inject(DestroyRef);
  protected readonly lang = inject(LanguageService).lang;
  protected readonly texts = textsFor(this.lang);
  protected readonly t = this.texts.catalog;

  /** The user's parts, read a page at a time from the server; only the text of the parts of the page is read. */
  protected readonly pager = serverPager<CatalogItem>({
    listId: 'vector-catalog',
    read: (query) =>
      this.port.partsPage({ ...query, source: 'user', kind: 'vector' }).pipe(
        take(1),
        switchMap((page) => (page.items.length === 0 ? of({ items: [] as CatalogItem[], total: page.total }) : forkJoin(page.items.map((p) => this.read(p.name))).pipe(map((texts) => ({ items: this.show(texts, page.items), total: page.total }))))),
      ),
  });
  protected readonly view = computed<View>(() => {
    if (this.pager.failure() && this.pager.items().length === 0) return 'offline';
    return this.pager.loaded() ? 'ready' : 'loading';
  });
  /** Why the page could not be read, in the server's words. */
  protected readonly why = computed(() => {
    const e = this.pager.failure();
    return e ? (e instanceof Error ? e.message : this.texts.unknownError) : '';
  });
  /** There is no vector part to show and no other page that might have one. */
  protected readonly empty = computed(() => this.pager.items().length === 0 && this.pager.total() <= this.pager.size());
  protected readonly busy = signal<Readonly<Record<string, string>>>({});
  protected readonly notice = signal<{ text: string; problem: boolean } | undefined>(undefined);
  private readonly docs = new Map<string, ReturnType<typeof fromPart>>();

  constructor() {
    this.load();
  }

  protected load(): void {
    this.notice.set(undefined);
    this.pager.reload();
  }

  /** The text of a part, or nothing when the server cannot give it (a part that vanished meanwhile is not an error of the page). */
  private read(name: string): Observable<PartText | undefined> {
    return this.port.partText(name).pipe(
      take(1),
      catchError(() => of(undefined)),
    );
  }

  /** The cards of one page: the parts whose text carries a vector model, with their thumbnail; the others are left out. */
  private show(texts: readonly (PartText | undefined)[], parts: readonly { name: string; description: string }[]): CatalogItem[] {
    this.docs.clear();
    const items: CatalogItem[] = [];
    for (const text of texts) {
      if (!text) continue;
      const made = fromPart({ manifest: text.manifest, fragment: text.fragment });
      if (!('doc' in made)) continue;
      this.docs.set(text.name, made);
      const description = parts.find((p) => p.name === text.name)?.description ?? '';
      items.push({ name: text.name, description, thumbnail: thumbnail(toSvg(made.doc, 0)) });
    }
    return items;
  }

  protected openPart(name: string): void {
    const made = this.docs.get(name);
    if (!made || !('doc' in made)) return;
    this.handoff.give({ ...made.doc, name: made.doc.name ?? name, partName: name });
    void this.router.navigate([this.base, 'editor']);
  }

  protected removePart(name: string, force: boolean): void {
    this.notice.set(undefined);
    // Deleting leaves nothing else to do: a blocking job of the busy layer. A wait that was stopped ends in the refusal branch (the part was not confirmed deleted).
    this.blocking
      .run({ label: this.t.busyRemoving, onAbandon: 'error', cancel: { kind: 'abort' } }, this.port.removePart(name, force))
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe({
        complete: () => {
          this.busy.update(({ [name]: _gone, ...rest }) => rest);
          this.docs.delete(name);
          this.pager.reload();
        },
        error: (e: unknown) => {
          if (e instanceof AnimationFailure && e.kind === 'busy' && !force) this.busy.update((b) => ({ ...b, [name]: e.reason }));
          else this.notice.set({ text: this.t.refused(e instanceof Error ? e.message : this.texts.unknownError), problem: true });
        },
      });
  }
}
