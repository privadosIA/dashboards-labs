import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { PagedList, serverPager } from '@lab/paged-list';

import { ListFilter } from '../shared/list-filter/list-filter';

import { injectLink } from '../core/links';
import { ANIMATION } from '../animation/tokens';
import type { Song, SongTrack } from '@lab/animation-core';
import { LanguageService } from '../core/language';
import { textsFor } from '../core/texts';
import { failureText } from '../shared/failure-text';
import { SongCard } from './song-card/song-card';
import { ListLoading } from '../shared/list-loading/list-loading';

/** The library's songs, to pick one and make a piece from it. Nothing here makes or changes a song. */
@Component({
  selector: 'app-songs-page',
  imports: [SongCard, PagedList, ListFilter, ListLoading],
  templateUrl: './songs.page.html',
  styleUrl: './songs.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SongsPage implements OnInit {
  private readonly port = inject(ANIMATION);
  private readonly router = inject(Router);
  protected readonly link = injectLink();
  private readonly texts = textsFor(inject(LanguageService).lang);
  protected readonly t = this.texts.songs;
  protected readonly common = this.texts;
  protected readonly lang = inject(LanguageService).lang;

  /** The library's tracks, a page at a time, with the versions that match the search; the server groups, searches and cuts. */
  protected readonly pager = serverPager<SongTrack>({
    listId: 'motion-songs',
    read: (query) => this.port.songsPage(query),
  });
  /** Why the page could not be read, in the server's words. */
  protected readonly error = computed(() => (this.pager.failure() === null ? '' : failureText(this.pager.failure(), this.texts)));

  ngOnInit(): void {
    this.pager.reload();
  }

  protected animate(song: Song): void {
    void this.router.navigate([this.link('new')], { queryParams: { project: song.project, track: song.trackId, variant: song.variant } });
  }
}
