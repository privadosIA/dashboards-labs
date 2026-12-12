import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { Router, RouterLink } from '@angular/router';
import { PagedList } from '@lab/paged-list';

import { injectLink } from '../core/links';
import type { Piece } from '@lab/animation-core';
import { ANIMATION } from '../animation/tokens';
import { LanguageService } from '../core/language';
import { textsFor } from '../core/texts';
import { ConfirmDialog, type ConfirmData } from '../shared/confirm-dialog/confirm.dialog';
import { failureText } from '../shared/failure-text';
import { ListFilter, pieceMatcher, pieceStateChips } from '../shared/list-filter/list-filter';
import { LoadExample } from './load-example/load-example';
import { PieceCard } from './piece-card/piece-card';
import { ListLoading } from '../shared/list-loading/list-loading';

/** The pieces, newest first. The port refreshes them while any is being drawn, so progress moves by itself. */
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
  private readonly dialog = inject(MatDialog);
  private readonly destroyed = inject(DestroyRef);
  private readonly texts = textsFor(inject(LanguageService).lang);
  protected readonly t = this.texts.pieces;
  protected readonly common = this.texts;
  protected readonly lang = inject(LanguageService).lang;

  protected readonly pieces = signal<readonly Piece[] | null>(null);
  /** What the list is narrowed to: `all`, or one state. */
  protected readonly state = signal('all');
  protected readonly query = signal('');
  /** One chip per state that some piece is in, with how many are, and the whole list first. */
  protected readonly chips = computed(() => pieceStateChips(this.pieces() ?? [], this.t.states, this.common.filters.all));
  protected readonly match = computed(() => pieceMatcher(this.state(), this.query()));
  /** Why the last deletion did not happen, in the server's words. */
  protected readonly refused = signal('');

  ngOnInit(): void {
    this.port
      .pieces()
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe((list) => this.pieces.set(list));
  }

  protected open(piece: Piece): void {
    void this.router.navigate([this.link('pieces', piece.id)]);
  }

  protected remove(piece: Piece): void {
    const data: ConfirmData = { title: this.t.removeTitle, message: `${piece.title}: ${this.t.removeMessage}`, action: this.t.removeAction, danger: true };
    this.dialog
      .open<ConfirmDialog, ConfirmData, boolean>(ConfirmDialog, { data })
      .afterClosed()
      .subscribe((go) => {
        if (!go) return;
        this.refused.set('');
        this.port
          .remove(piece.id)
          .pipe(takeUntilDestroyed(this.destroyed))
          .subscribe({ error: (e) => this.refused.set(failureText(e, this.texts)) });
      });
  }
}
