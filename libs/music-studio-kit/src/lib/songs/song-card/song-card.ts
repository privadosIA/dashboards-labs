import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { ConfirmDelete, type ConfirmRequest } from '@lab/confirm-ui';
import { RouterLink } from '@angular/router';
import { TicketService } from '@lab/server-connection';

import { LanguageService } from '../../core/language';
import { MUSIC_STUDIO_OPTIONS } from '../../core/options';
import { textsFor } from '../../core/texts';
import { formatClock } from '../../shared/format';
import { GENERATORS, GENERATOR_LABELS } from '../../song/generators';
import { isFinished, type Song } from '../../song/model';
import { parseTags } from '../../song/style';
import { SaveLinkDirective } from '@lab/server-connection';

/** One song of the history: what it is, where it is, and what can be done with it. It decides nothing: the panel listens. */
@Component({
  selector: 'app-song-card',
  imports: [ConfirmDelete, RouterLink, SaveLinkDirective],
  templateUrl: './song-card.html',
  styleUrl: './song-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SongCard {
  readonly song = input.required<Song>();
  readonly retry = output<Song>();
  readonly load = output<Song>();
  readonly cancelled = output<Song>();
  readonly remove = output<Song>();

  protected readonly t = textsFor(inject(LanguageService).lang);
  private readonly tickets = inject(TicketService);
  private readonly videoclipBase = inject(MUSIC_STUDIO_OPTIONS, { optional: true })?.videoclipBase;

  /** The router commands of the song's videoclip: only a finished song of the server, in a host that mounted it. */
  protected readonly videoclip = computed(() => {
    const song = this.song();
    return this.videoclipBase && song.track && song.state.phase === 'done' ? [this.videoclipBase, 'song', song.id, song.track, '0'] : null;
  });

  protected readonly generator = computed(() => GENERATOR_LABELS[this.song().generator]);
  /** The style as chips when the generator reads tags, as the sentence it is when it does not. */
  protected readonly tags = computed(() => (GENERATORS[this.song().generator].style === 'tags' ? parseTags(this.song().style) : []));
  protected readonly state = computed(() => this.song().state);
  protected readonly finished = computed(() => isFinished(this.song()));
  protected readonly clock = computed(() => {
    const s = this.state();
    return s.phase === 'done' ? formatClock(s.seconds) : '';
  });
  protected readonly audio = computed(() => {
    const s = this.state();
    return s.phase === 'done' ? this.tickets.withTicket(s.url) : '';
  });
  protected readonly queue = computed(() => {
    const s = this.state();
    return s.phase === 'queued' && s.position ? this.t.songs.queuedAt.replace('{n}', String(s.position)) : this.t.songs.queued;
  });

  /** What the shared confirmation asks before the song is deleted from the server. */
  protected removeRequest(): ConfirmRequest {
    return { thing: this.song().title, noun: this.t.confirm.noun };
  }
}
