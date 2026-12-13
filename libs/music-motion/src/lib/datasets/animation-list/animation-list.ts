import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { PagedList, serverPager } from '@lab/paged-list';
import { catchError, of } from 'rxjs';

import { type Piece, type PieceCounts, isBusy } from '@lab/animation-core';
import { ANIMATION } from '../../animation/tokens';
import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { ListFilter, pieceStateChipsOf } from '../../shared/list-filter/list-filter';
import { ExportDataset } from '../../shared/export-dataset/export-dataset';
import { failureText } from '../../shared/failure-text';
import { ListLoading } from '../../shared/list-loading/list-loading';

/** How often the page on screen is read again while an animation on it is being drawn. */
const WATCH_MS = 1500;

/** The animations of this server, newest first, a page at a time, each with the Export of its dataset: a dataset is one animation, never the whole server. */
@Component({
  selector: 'app-animation-list',
  imports: [ExportDataset, PagedList, ListFilter, ListLoading],
  templateUrl: './animation-list.html',
  styleUrl: './animation-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnimationList implements OnInit {
  private readonly port = inject(ANIMATION);
  protected readonly lang = inject(LanguageService).lang;
  private readonly texts = textsFor(this.lang);
  protected readonly t = this.texts.datasets.export;
  protected readonly states = this.texts.pieces.states;
  protected readonly filters = this.texts.filters;
  protected readonly retry = this.texts.retry;

  /** The page on screen, its total and the search. The server searches the title of the piece and the title its song had when it was made, which the row also shows. */
  protected readonly pager = serverPager<Piece, { state?: string }, PieceCounts>({
    listId: 'motion-dataset-animations',
    read: (query) => this.port.piecesPage(query),
    counts: (query) => this.port.piecesCounts({ ...(query.q ? { q: query.q } : {}) }),
    refreshWhile: { when: (items) => items.some(isBusy), everyMs: WATCH_MS },
  });

  /** The library's songs, read once to name the song of each row; a library that cannot be read leaves the piece's own title. */
  private readonly songs = toSignal(this.port.songs().pipe(catchError(() => of([]))), { initialValue: [] });

  /** The song of a piece by its title in the library; the piece's own title when the library does not have it any more. */
  protected readonly songTitle = computed(() => {
    const songs = this.songs();
    return (p: Piece): string => songs.find((s) => s.project === p.source.project && s.trackId === p.source.trackId && s.variant === p.source.variant)?.title ?? p.title;
  });
  protected readonly refused = signal('');
  /** One chip for all the pieces and one per state the server counted, each with its number. */
  protected readonly chips = computed(() => pieceStateChipsOf(this.pager.counts(), this.pager.filters().state ?? 'all', this.states, this.filters.all));
  protected readonly chosen = computed(() => this.pager.filters().state ?? 'all');

  protected choose(state: string): void {
    this.pager.setFilters({ state: state === 'all' ? undefined : state });
  }

  protected stateText(p: Piece): string {
    return this.states[p.state];
  }

  /** Why the page could not be read, in the server's words. */
  protected failed(): string {
    return failureText(this.pager.failure(), this.texts);
  }

  ngOnInit(): void {
    this.pager.reload();
  }
}
