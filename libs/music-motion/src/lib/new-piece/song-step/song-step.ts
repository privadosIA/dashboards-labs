import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output } from '@angular/core';
import { PagedList, serverPager } from '@lab/paged-list';

import type { Song, SongTrack } from '@lab/animation-core';
import { ANIMATION } from '../../animation/tokens';
import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { failureText } from '../../shared/failure-text';
import { formatClock } from '../../shared/format';
import { ListFilter } from '../../shared/list-filter/list-filter';
import { SongCard } from '../../songs/song-card/song-card';
import { ListLoading } from '../../shared/list-loading/list-loading';

/** The second step of a new animation: the song of the library it follows, picked from the same cards as the Songs screen, a page of tracks at a time. */
@Component({
  selector: 'app-song-step',
  imports: [SongCard, PagedList, ListFilter, ListLoading],
  templateUrl: './song-step.html',
  styleUrl: './song-step.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SongStep implements OnInit {
  /** The song chosen so far. */
  readonly chosen = input<Song | null>(null);
  readonly picked = output<Song>();

  private readonly port = inject(ANIMATION);
  protected readonly lang = inject(LanguageService).lang;
  protected readonly common = textsFor(this.lang);
  protected readonly t = this.common.newAnimation.song;
  protected readonly clock = formatClock;
  protected readonly pager = serverPager<SongTrack>({
    listId: 'motion-new-songs',
    read: (query) => this.port.songsPage(query),
  });
  /** Why the page could not be read, in the server's words. */
  protected readonly error = computed(() => (this.pager.failure() === null ? '' : failureText(this.pager.failure(), this.common)));

  ngOnInit(): void {
    this.pager.reload();
  }
}
