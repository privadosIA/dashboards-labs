import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PagedList, serverPager } from '@lab/paged-list';
import { Router } from '@angular/router';

import { injectLink } from '../../core/links';
import type { Draft } from '@lab/animation-core';
import { ANIMATION } from '../../animation/tokens';
import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { ConfirmService } from '@lab/confirm-ui';
import { askConfirm, type ConfirmData } from '../../shared/confirm/confirm';
import { failureText } from '../../shared/failure-text';
import { ListLoading } from '../../shared/list-loading/list-loading';
import { AskPart } from '../ask-part/ask-part';
import { DraftFilters, type KindFilter, type StateFilter } from '../filters/draft-filters';

/**
 * The part drafts (and the scene drafts), newest first, with the form that asks for one. The port reads the list again while one is being written.
 * The parts that are approved are in `PartsPage`.
 */
@Component({
  selector: 'app-drafts-page',
  imports: [AskPart, DraftFilters, ListLoading, PagedList],
  templateUrl: './drafts.page.html',
  styleUrl: './drafts.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DraftsPage implements OnInit {
  private readonly port = inject(ANIMATION);
  private readonly router = inject(Router);
  protected readonly link = injectLink();
  private readonly confirm = inject(ConfirmService);
  private readonly destroyed = inject(DestroyRef);
  protected readonly lang = inject(LanguageService).lang;
  private readonly texts = textsFor(this.lang);
  protected readonly t = this.texts.parts;
  protected readonly common = this.texts;

  /** The drafts of the server, a page at a time, in the state the chips choose. While one is being written the page is read again. */
  protected readonly pager = serverPager<Draft, { state?: string; kind?: 'scene' | 'part' }>({
    listId: 'motion-part-drafts',
    read: (q) => this.port.draftsPage(q),
    refreshWhile: { when: (items) => items.some((d) => d.state === 'writing'), everyMs: 1500 },
  });
  protected readonly stateFilter = signal<StateFilter>('all');
  protected readonly kindFilter = signal<KindFilter>('all');
  /** Whether a state or a kind is chosen, so that a page with nothing says no draft matches instead of that there are none. */
  protected readonly narrowing = computed(() => this.stateFilter() !== 'all' || this.kindFilter() !== 'all');
  /** Why the page could not be read, in the server's words; the page that was on screen stays. */
  protected readonly loadFailed = computed(() => (this.pager.failure() === null ? '' : failureText(this.pager.failure(), this.texts)));
  /** Why a deletion did not happen, in the server's words. */
  protected readonly refused = signal('');

  ngOnInit(): void {
    this.pager.reload();
  }

  /** A state chosen: the server keeps the drafts in it, from the first page. */
  protected choose(state: StateFilter): void {
    this.stateFilter.set(state);
    this.pager.setFilters({ state: state === 'all' ? undefined : state });
  }

  /** A kind chosen: the server keeps the scene drafts or the part drafts, from the first page. */
  protected chooseKind(kind: KindFilter): void {
    this.kindFilter.set(kind);
    this.pager.setFilters({ kind: kind === 'all' ? undefined : kind });
  }

  /** What a draft's state is called; the template gets the draft of a page untyped, so it cannot index the texts itself. */
  protected stateText(d: Draft): string {
    return this.t.states[d.state];
  }

  protected open(draft: Draft): void {
    void this.router.navigate([this.link('parts', draft.id)]);
  }

  protected remove(draft: Draft): void {
    const data: ConfirmData = { title: this.t.removeTitle, message: `${draft.name ?? draft.request}: ${this.t.removeMessage}`, action: this.t.removeAction };
    askConfirm(this.confirm, data)
      .subscribe((go) => {
        if (!go) return;
        this.refused.set('');
        this.port
          .removeDraft(draft.id)
          .pipe(takeUntilDestroyed(this.destroyed))
          .subscribe({ next: () => this.pager.reload(), error: (e) => this.refused.set(failureText(e, this.texts)) });
      });
  }
}
