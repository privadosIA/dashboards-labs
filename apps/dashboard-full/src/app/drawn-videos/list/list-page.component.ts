import { AutoAnimateDirective } from '@lab/motion-ui';
import { ChangeDetectionStrategy, Component, LOCALE_ID, OnInit, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { ConfirmService } from '@lab/confirm-ui';
import { PagedList, serverPager } from '@lab/paged-list';
import { firstValueFrom } from 'rxjs';

import { Lang } from '../../core/language';
import { openConfirm } from '../../shared/confirm/open-confirm';
import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';
import { PageHeaderComponent } from '../../shared/page-header/page-header.component';
import { Problem, explain } from '../drawn-errors';
import { clockOf, excerptLength, isActive, stateLabel, videoState } from '../drawn-text';
import { DrawnVideosApi } from '../drawn-videos.api';
import { DrawnPiece } from '../drawn-videos.types';
import { FilmLooksStore } from '../film-looks.store';
import { isVertical } from '../format';
import { PictureQueue } from '../picture/picture-queue';
import { DrawnPictureComponent } from '../picture/picture.component';
import { DrawnProblemComponent } from '../problem/problem.component';

/** The drawn videos, a page at a time from the server, with a search and a state. */
@Component({
  selector: 'app-drawn-videos-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AutoAnimateDirective,
    DrawnPictureComponent,
    DrawnProblemComponent,
    EmptyStateComponent,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    PagedList,
    PageHeaderComponent,
    RouterLink,
  ],
  providers: [PictureQueue],
  templateUrl: './list-page.component.html',
  styleUrl: './list-page.component.scss',
})
export class DrawnVideosListComponent implements OnInit {
  private readonly api = inject(DrawnVideosApi);
  private readonly confirm = inject(ConfirmService);
  private readonly looks = inject(FilmLooksStore);
  private readonly locale = inject(LOCALE_ID);
  /** The person's movements have their page only with a server that makes them. */
  protected readonly written = this.looks.written;
  protected readonly lang: Lang = this.locale.startsWith('es') ? 'es' : 'en';

  protected readonly pager = serverPager<DrawnPiece, { state: string }>({
    listId: 'drawn-videos',
    filters: { state: '' },
    // `any`: only the pieces made in a look, filtered by the server
    read: (q) => this.api.list({ look: 'any', limit: q.limit, offset: q.offset, q: q.q, state: q.state }),
    refreshWhile: { when: (items) => items.some(isActive), everyMs: 5000 },
  });
  protected readonly problem = signal<Problem | null>(null);

  ngOnInit(): void {
    void this.looks.load();
    this.pager.reload();
  }

  protected readonly upright = isVertical;
  protected readonly part = excerptLength;

  protected state(piece: DrawnPiece): string {
    return stateLabel(videoState(piece));
  }

  protected lookTitle(piece: DrawnPiece): string {
    return this.looks.looks().find((l) => l.name === piece.look)?.title[this.lang] ?? piece.look ?? '';
  }

  private seconds(piece: DrawnPiece): number {
    return piece.estimate?.frames && piece.fps ? piece.estimate.frames / piece.fps : 0;
  }

  protected length(piece: DrawnPiece): string {
    const s = this.seconds(piece);
    return s ? clockOf(s) : '';
  }

  protected date(piece: DrawnPiece): string {
    return new Intl.DateTimeFormat(this.locale, { dateStyle: 'medium' }).format(new Date(piece.created_at));
  }

  /** A finished video shows one of its pictures; until then, the picture of its look. */
  protected still(piece: DrawnPiece): string | null {
    if (videoState(piece) === 'done' && this.seconds(piece)) return this.api.frameAddress(piece.id, this.seconds(piece) / 3);
    return this.looks.looks().find((l) => l.name === piece.look)?.still ?? null;
  }

  protected async remove(piece: DrawnPiece): Promise<void> {
    const name = piece.title || piece.id;
    const yes = await firstValueFrom(
      openConfirm(this.confirm, {
        title: $localize`:@@drawn.list.deleteTitle:Delete the video “${name}:name:”?`,
        confirmLabel: $localize`:@@drawn.list.deleteConfirm:Delete the video`,
        destructive: true,
        lost: [$localize`:@@drawn.list.deleteLost:The video, its scenes and its pictures`],
        kept: [$localize`:@@drawn.list.deleteKept:The song`],
      }),
    );
    if (!yes) return;
    this.problem.set(null);
    try {
      await firstValueFrom(this.api.remove(piece.id));
    } catch (e) {
      this.problem.set(explain(e, $localize`:@@drawn.list.deleteFailed:The video could not be deleted. Try again.`));
    }
    this.pager.reload();
  }
}
