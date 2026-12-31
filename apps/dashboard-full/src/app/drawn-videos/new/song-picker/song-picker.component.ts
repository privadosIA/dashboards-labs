import { AutoAnimateDirective } from '@lab/motion-ui';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, LOCALE_ID, OnInit, inject, input, output, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { PagedList, serverPager } from '@lab/paged-list';

import { LibrarySong } from '../../../core/api.models';
import { ApiService } from '../../../core/api.service';
import { AudioPlayerService } from '../../../core/audio-player.service';
import { clockOf } from '../../drawn-text';

/** Chooses one song of the library, a page at a time with a search. Only exported songs are in the library. */
@Component({
  selector: 'app-drawn-song-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AutoAnimateDirective, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressBarModule, NgTemplateOutlet, PagedList],
  templateUrl: './song-picker.component.html',
  styleUrl: './song-picker.component.scss',
})
export class SongPickerComponent implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly lang = inject(LOCALE_ID).startsWith('es') ? 'es' : 'en';

  protected readonly listenLabel = $localize`:@@drawn.new.listen:Listen to the song`;
  protected readonly pauseLabel = $localize`:@@drawn.new.pause:Pause the song`;

  readonly chosen = input<LibrarySong | null>(null);
  readonly choose = output<LibrarySong | null>();

  /** The separated parts of a song (drums, bass…) are left out until the person asks for them; the server pages without them. */
  protected readonly pager = serverPager<LibrarySong, { parts?: 'false' }>({
    listId: 'drawn-songs',
    read: (q) => this.api.listLibrarySongs({ limit: q.limit, offset: q.offset, q: q.q, sort: '-created_at', parts: q.parts }),
    filters: { parts: 'false' },
  });

  private readonly player = inject(AudioPlayerService);
  private readonly audio = viewChild.required<ElementRef<HTMLAudioElement>>('audio');
  /** The key of the song that sounds, and of the last one that could not be heard. */
  protected readonly playing = signal('');
  protected readonly silent = signal('');

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopAudio());
  }

  protected showParts(show: boolean): void {
    this.pager.setFilters({ parts: show ? undefined : 'false' });
  }

  protected listen(song: LibrarySong): void {
    const audio = this.audio().nativeElement;
    if (this.playing() === song.key) return this.stopAudio();
    this.silent.set('');
    this.playing.set(song.key);
    audio.src = this.api.artifactUrl(song.project, song.file);
    this.player.started(audio);
    audio.play()?.catch(() => this.failed());
  }

  /** Paused from outside (another player took the turn) or by the button; a change of song pauses and plays again at once. */
  protected paused(): void {
    if (this.audio().nativeElement.paused) this.playing.set('');
  }

  protected ended(): void {
    this.playing.set('');
  }

  protected failed(): void {
    const key = this.playing();
    if (!key) return;
    this.playing.set('');
    this.silent.set(key);
  }

  private stopAudio(): void {
    const audio = this.audio().nativeElement;
    if (this.playing()) audio.pause();
    this.playing.set('');
    this.player.stopped(audio);
  }

  ngOnInit(): void {
    this.pager.reload();
  }

  protected length(song: LibrarySong): string {
    const seconds = song.duration ?? song.audio_seconds;
    return seconds ? clockOf(seconds) : '';
  }
}
