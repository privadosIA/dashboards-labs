import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ConfirmService } from '@lab/confirm-ui';

import { LanguageService } from '../../../core/language';
import { textsFor } from '../../../core/texts';
import type { SongVideoclip } from '../../../port/model';

/** One videoclip of the song: its title, state, progress, date, size and the video, with Open (when the host has a page for a piece) and Delete. */
@Component({
  selector: 'tr[lab-video-row]',
  imports: [DatePipe, RouterLink],
  templateUrl: './video-row.html',
  styleUrl: './video-row.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-testid]': "'clip-' + piece().id", '[attr.data-state]': 'piece().state' },
})
export class VideoRow {
  readonly piece = input.required<SongVideoclip>();
  /** The router commands of the piece's page in the host; without them there is no Open. */
  readonly link = input<readonly string[] | null>(null);
  /** The address the video is played at (the host's server), when the piece is done. */
  readonly videoUrl = input<string | null>(null);
  readonly busy = input(false);
  readonly refusal = input('');
  /** The person confirmed the deletion: the list does it. */
  readonly remove = output<SongVideoclip>();

  private readonly confirm = inject(ConfirmService);

  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang).videoclips;
  protected readonly locale = this.lang === 'es' ? 'es' : 'en';
  protected readonly size = computed(() => {
    const bytes = this.piece().sizeBytes;
    return bytes ? this.t.size((bytes / 1_000_000).toFixed(1)) : '';
  });
  protected readonly running = computed(() => this.piece().state === 'queued' || this.piece().state === 'running');

  /** Asks first, naming the piece and what goes with it (and that a piece being drawn is cancelled); only a yes asks the list to delete. */
  protected async delete(): Promise<void> {
    const piece = this.piece();
    const { confirmed } = await this.confirm.ask({
      thing: piece.title,
      noun: this.lang === 'es' ? 'pieza' : 'piece',
      lost: [...(piece.video ? [this.t.lostVideo] : []), this.t.lostRun],
      ...(this.running() ? { detail: this.t.willCancel } : {}),
    });
    if (confirmed) this.remove.emit(piece);
  }
}
