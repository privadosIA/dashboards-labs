import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { PagedList, serverPager } from '@lab/paged-list';

import { ListFilter, type FilterOption } from '../shared/list-filter/list-filter';

import { injectLink } from '../core/links';
import { isAnalysing, isBreakingDown, type Reference } from '@lab/animation-core';
import { ANIMATION } from '../animation/tokens';
import { LanguageService } from '../core/language';
import { textsFor } from '../core/texts';
import { ConfirmService } from '@lab/confirm-ui';
import { askConfirm, type ConfirmData } from '../shared/confirm/confirm';
import { failureText } from '../shared/failure-text';
import { AddReference } from './add-reference/add-reference';
import { ReferenceCard } from './reference-card/reference-card';
import { ListLoading } from '../shared/list-loading/list-loading';

/** The references, newest first, and the form that adds one. The port reads the list again while one is analysing. */
@Component({
  selector: 'app-references-page',
  imports: [AddReference, ReferenceCard, PagedList, ListFilter, ListLoading],
  templateUrl: './references.page.html',
  styleUrl: './references.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReferencesPage implements OnInit {
  private readonly port = inject(ANIMATION);
  private readonly router = inject(Router);
  protected readonly link = injectLink();
  private readonly confirm = inject(ConfirmService);
  private readonly destroyed = inject(DestroyRef);
  private readonly texts = textsFor(inject(LanguageService).lang);
  protected readonly t = this.texts.references;
  protected readonly common = this.texts;
  protected readonly lang = inject(LanguageService).lang;

  /** The state the chips choose: one, or `all`. The server keeps the references in it. */
  protected readonly state = signal('all');
  /** The references of the server, a page at a time (the search is over the title, the tags and the notes of the server). While one is analysing the page is read again. */
  protected readonly pager = serverPager<Reference, { state?: string }>({
    listId: 'motion-references',
    read: (q) => this.port.referencesPage(q),
    refreshWhile: { when: (items) => items.some((r) => isAnalysing(r) || isBreakingDown(r)), everyMs: 1500 },
  });
  /** One chip per state and the one for all of them; with no counts, since the server pages the list and cannot say how many are in each state. */
  protected readonly chips = computed<FilterOption[]>(() => [
    { value: 'all', label: this.common.filters.all },
    ...(['analysing', 'ready', 'failed'] as const).map((s) => ({ value: s, label: this.t.states[s] })),
  ]);
  /** Whether the person is narrowing the list, so that a page with nothing says nothing matches instead of that there are none. */
  protected readonly narrowing = computed(() => this.state() !== 'all' || this.pager.search().trim().length > 0);
  /** Why the page could not be read, in the server's words; the page that was on screen stays. */
  protected readonly loadFailed = computed(() => (this.pager.failure() === null ? '' : failureText(this.pager.failure(), this.texts)));
  /** What the newest finished learning of each reference kept, by reference. */
  protected readonly taught = signal<Readonly<Record<string, { readonly styles: number; readonly parts: number }>>>({});
  /** Why a deletion did not happen, in the server's words. */
  protected readonly refused = signal('');

  ngOnInit(): void {
    this.pager.reload();
    // One read of the learnings for the whole list; a server that cannot say leaves the cards as they were.
    this.port
      .learnings()
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe({
        next: (list) => {
          const out: Record<string, { styles: number; parts: number }> = {};
          for (const l of list) if (l.state === 'ready' && !(l.referenceId in out)) out[l.referenceId] = { styles: l.styles.length, parts: l.partDrafts.length };
          this.taught.set(out);
        },
        error: () => undefined,
      });
  }

  protected choose(state: string): void {
    this.state.set(state);
    this.pager.setFilters({ state: state === 'all' ? undefined : state });
  }

  protected open(reference: Reference): void {
    void this.router.navigate([this.link('references', reference.id)]);
  }

  protected remove(reference: Reference): void {
    const data: ConfirmData = { title: this.t.removeTitle, message: `${reference.title}: ${this.t.removeMessage}`, action: this.t.removeAction };
    askConfirm(this.confirm, data)
      .subscribe((go) => {
        if (!go) return;
        this.refused.set('');
        this.port
          .removeReference(reference.id)
          .pipe(takeUntilDestroyed(this.destroyed))
          .subscribe({ next: () => this.pager.reload(), error: (e) => this.refused.set(failureText(e, this.texts)) });
      });
  }
}
