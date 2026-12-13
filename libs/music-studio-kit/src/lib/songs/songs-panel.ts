import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BusyService } from '@lab/busy-ui';
import { PagedList, serverPager } from '@lab/paged-list';
import { firstValueFrom } from 'rxjs';

import { LanguageService } from '../core/language';
import { textsFor } from '../core/texts';
import { isFinished, type Song } from '../song/model';
import { requestOf } from '../song/request';
import { SongDraftStore } from '../song/draft.store';
import { SONGS } from '../song/tokens';
import { SongCard } from './song-card/song-card';

/** The right side of the page: the songs this dashboard made, newest first, and what can be done with each. */
@Component({
  selector: 'app-songs-panel',
  templateUrl: './songs-panel.html',
  styleUrl: './songs-panel.scss',
  imports: [SongCard, PagedList],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SongsPanel implements OnInit {
  private readonly port = inject(SONGS);
  private readonly draft = inject(SongDraftStore);
  private readonly busy = inject(BusyService);
  protected readonly t = textsFor(inject(LanguageService).lang);
  protected readonly lang = inject(LanguageService).lang;
  /** The songs, a page at a time (the server pages the history); the page is read again while one is unfinished and whenever this dashboard asks for, cancels or removes one. */
  protected readonly pager = serverPager<Song>({
    listId: 'studio-songs',
    initialSize: 5,
    read: (query) => this.port.songsPage(query),
    refreshWhile: { when: (songs) => songs.some((s) => !isFinished(s)), everyMs: 1500 },
  });
  protected readonly failed = signal(false);

  constructor() {
    this.port.changes?.pipe(takeUntilDestroyed()).subscribe(() => this.pager.reload());
  }

  ngOnInit(): void {
    this.pager.reload();
  }

  protected async cancel(song: Song): Promise<void> {
    await this.attempt(firstValueFrom(this.port.cancel(song.id)));
  }

  protected async retry(song: Song): Promise<void> {
    await this.attempt(firstValueFrom(this.port.generate(requestOf(song))));
  }

  /** The song's title, lyrics and style go to the form, to write a variation of it. */
  protected load(song: Song): void {
    this.draft.load(song);
  }

  /** The song card asked first, in the shared confirmation. Deleting leaves nothing else to do: a blocking job of the busy layer, with Stop waiting (the server cannot stop it). */
  protected async remove(song: Song): Promise<void> {
    await this.attempt(firstValueFrom(this.busy.run({ label: this.t.busy.removing, onAbandon: 'error', cancel: { kind: 'abort' } }, this.port.remove(song.id))));
  }

  private async attempt(work: Promise<unknown>): Promise<void> {
    this.failed.set(false);
    try {
      await work;
    } catch {
      this.failed.set(true);
    }
  }
}
