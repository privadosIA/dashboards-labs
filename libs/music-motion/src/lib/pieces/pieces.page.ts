import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { PagedList, serverPager } from '@lab/paged-list';

import { injectLink } from '../core/links';
import { type Piece, type PieceCounts, isBusy } from '@lab/animation-core';
import { ANIMATION } from '../animation/tokens';
import { LanguageService } from '../core/language';
import { textsFor } from '../core/texts';
import { ConfirmService } from '@lab/confirm-ui';
import { askConfirm, type ConfirmData } from '../shared/confirm/confirm';
import { failureText } from '../shared/failure-text';
import { ListFilter, pieceStateChipsOf } from '../shared/list-filter/list-filter';
import { LoadExample } from './load-example/load-example';
import { PieceCard } from './piece-card/piece-card';
import { ListLoading } from '../shared/list-loading/list-loading';

/** How often the page on screen is read again while a piece on it is being drawn, so its progress moves by itself. */
const WATCH_MS = 1500;

/** The pieces, newest first, one page at a time from the server. The page is read again while a piece on it is being drawn. */
@Component({
  selector: 'app-pieces-page',
  imports: [LoadExample, PieceCard, RouterLink, PagedList, ListFilter, ListLoading],
  templateUrl: './pieces.page.html',
  styleUrl: './pieces.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PiecesPage implements OnInit {
  private readonly port = inject(ANIMATION);
  private readonly router = inject(Router);
  protected readonly link = injectLink();
  private readonly confirm = inject(ConfirmService);
  private readonly destroyed = inject(DestroyRef);
  private readonly texts = textsFor(inject(LanguageService).lang);
  protected readonly t = this.texts.pieces;
  protected readonly common = this.texts;
  protected readonly lang = inject(LanguageService).lang;

  /** The page on screen, its total and the search; the server cuts and searches. */
  protected readonly pager = serverPager<Piece, { state?: string }, PieceCounts>({
    listId: 'motion-pieces',
    read: (query) => this.port.piecesPage(query),
    // the chips say how many pieces each state has under the search, read with every page
    counts: (query) => this.port.piecesCounts({ ...(query.q ? { q: query.q } : {}) }),
    refreshWhile: { when: (items) => items.some(isBusy), everyMs: WATCH_MS },
  });
  /** One chip for all the pieces and one per state the server counted, each with its number. */
  protected readonly chips = computed(() => pieceStateChipsOf(this.pager.counts(), this.pager.filters().state ?? 'all', this.t.states, this.common.filters.all));
  protected readonly chosen = computed(() => this.pager.filters().state ?? 'all');

  protected choose(state: string): void {
    this.pager.setFilters({ state: state === 'all' ? undefined : state });
  }

  /** Why the last deletion did not happen, in the server's words. */
  protected readonly refused = signal('');

  ngOnInit(): void {
    this.pager.reload();
  }

  /** Why the page could not be read, in the server's words. */
  protected failed(): string {
    return failureText(this.pager.failure(), this.texts);
  }

  protected open(piece: Piece): void {
    void this.router.navigate([this.link('pieces', piece.id)]);
  }

  protected remove(piece: Piece): void {
    const message = `${piece.title}: ${this.t.removeMessage}${isBusy(piece) ? ` ${this.t.removeRunning}` : ''}`;
    const data: ConfirmData = { title: this.t.removeTitle, message, action: this.t.removeAction };
    askConfirm(this.confirm, data)
      .subscribe((go) => {
        if (!go) return;
        this.refused.set('');
        this.port
          .remove(piece.id)
          .pipe(takeUntilDestroyed(this.destroyed))
          .subscribe({ next: () => undefined, complete: () => this.pager.reload(), error: (e) => this.refused.set(failureText(e, this.texts)) });
      });
  }
}
