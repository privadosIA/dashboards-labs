import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { AnimationFailure, type Piece, type PieceCounts, isBusy } from '@lab/animation-core';
import { IN_MEMORY_ANIMATION, ANIMATION, ListFilter, ListLoading, pieceStateChipsOf } from '@lab/music-motion';
import { PagedList, serverPager } from '@lab/paged-list';

import { LanguageService } from '../core/language';
import { MOTION_EDIT_BASE } from '../core/options';
import { textsFor } from '../core/texts';
import { ImportDataset } from './import/import-dataset';
import { PieceRow } from './piece-row/piece-row';

/** How often the page on screen is read again while a piece on it is being drawn. */
const WATCH_MS = 1500;

/**
 * The server's pieces, newest first, a page at a time: a list to open from. It makes none and deletes none (that is done in the Animation section). The page on
 * screen is read again while a piece on it is being drawn. In memory mode a button loads the example, which has no server to bring pieces.
 */
@Component({
  selector: 'app-pieces-page',
  imports: [PagedList, PieceRow, ImportDataset, RouterLink, ListFilter, ListLoading],
  templateUrl: './pieces.page.html',
  styleUrl: './pieces.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'motion-edit-kit' },
})
export class PiecesPage implements OnInit {
  private readonly port = inject(ANIMATION);
  private readonly memory = inject(IN_MEMORY_ANIMATION, { optional: true });
  private readonly router = inject(Router);
  private readonly base = inject(MOTION_EDIT_BASE);
  private readonly destroyed = inject(DestroyRef);
  protected readonly flowLink = `${this.base}/flow`;
  protected readonly lang = inject(LanguageService).lang;
  protected readonly texts = textsFor(this.lang);
  protected readonly t = this.texts.pieces;

  /** The page on screen, its total and the search; the server cuts, searches and sorts (newest first). */
  protected readonly pager = serverPager<Piece, { state?: string }, PieceCounts>({
    listId: 'motion-edit-pieces',
    read: (query) => this.port.piecesPage(query),
    // the chips say how many pieces each state has under the search, read with every page
    counts: (query) => this.port.piecesCounts({ ...(query.q ? { q: query.q } : {}) }),
    refreshWhile: { when: (items) => items.some(isBusy), everyMs: WATCH_MS },
  });
  /** One chip for all the pieces and one per state the server counted, each with its number. */
  protected readonly chips = computed(() => pieceStateChipsOf(this.pager.counts(), this.pager.filters().state ?? 'all', this.t.states, this.t.filters.all));
  protected readonly chosen = computed(() => this.pager.filters().state ?? 'all');
  protected readonly canLoadExample = this.memory !== null;
  protected readonly loaded = signal(false);
  protected readonly importing = signal(false);

  ngOnInit(): void {
    this.pager.reload();
  }

  /** Why the page could not be read, in the server's words. */
  protected failed(): string {
    const e = this.pager.failure();
    return e instanceof AnimationFailure ? e.reason : e instanceof Error ? e.message : String(e);
  }

  protected choose(state: string): void {
    this.pager.setFilters({ state: state === 'all' ? undefined : state });
  }

  protected open(piece: Piece): void {
    void this.router.navigate([`${this.base}/pieces`, piece.id]);
  }

  protected loadExample(): void {
    this.memory
      ?.loadSample()
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe(() => {
        this.loaded.set(true);
        this.pager.reload();
      });
  }
}
