import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { PagedList } from '@lab/paged-list';
import { Router } from '@angular/router';

import { injectLink } from '../../core/links';
import type { Draft } from '@lab/animation-core';
import { ANIMATION } from '../../animation/tokens';
import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { ConfirmDialog, type ConfirmData } from '../../shared/confirm-dialog/confirm.dialog';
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
  private readonly dialog = inject(MatDialog);
  private readonly destroyed = inject(DestroyRef);
  protected readonly lang = inject(LanguageService).lang;
  private readonly texts = textsFor(this.lang);
  protected readonly t = this.texts.parts;
  protected readonly common = this.texts;

  protected readonly drafts = signal<readonly Draft[] | null>(null);
  protected readonly stateFilter = signal<StateFilter>('all');
  protected readonly kindFilter = signal<KindFilter>('all');
  /** How many drafts failed in the whole list, whatever the chips choose. */
  protected readonly failedCount = computed(() => this.drafts()?.filter((d) => d.state === 'failed').length ?? 0);
  /** Changes only when a chip does, so the list goes back to its first page then and not on every refresh of the drafts. */
  protected readonly draftFilter = computed(() => {
    const state = this.stateFilter();
    const kind = this.kindFilter();
    return (d: Draft): boolean => (state === 'all' || d.state === state) && (kind === 'all' || (kind === 'scene') === (d.scene !== undefined));
  });
  /** Why the list could not be read, or a deletion did not happen, in the server's words. */
  protected readonly refused = signal('');

  ngOnInit(): void {
    this.port
      .drafts()
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe({ next: (list) => this.drafts.set(list), error: (e) => this.refused.set(failureText(e, this.texts)) });
  }

  /** What a draft's state is called; the template gets the draft of a page untyped, so it cannot index the texts itself. */
  protected stateText(d: Draft): string {
    return this.t.states[d.state];
  }

  protected open(draft: Draft): void {
    void this.router.navigate([this.link('parts', draft.id)]);
  }

  protected remove(draft: Draft): void {
    const data: ConfirmData = { title: this.t.removeTitle, message: `${draft.name ?? draft.request}: ${this.t.removeMessage}`, action: this.t.removeAction, danger: true };
    this.dialog
      .open<ConfirmDialog, ConfirmData, boolean>(ConfirmDialog, { data })
      .afterClosed()
      .subscribe((go) => {
        if (!go) return;
        this.refused.set('');
        this.port
          .removeDraft(draft.id)
          .pipe(takeUntilDestroyed(this.destroyed))
          .subscribe({ error: (e) => this.refused.set(failureText(e, this.texts)) });
      });
  }
}
