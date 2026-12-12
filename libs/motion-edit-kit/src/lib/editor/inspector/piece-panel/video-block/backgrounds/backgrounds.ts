import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { AnimationFailure, type PieceClip } from '@lab/animation-core';
import { ANIMATION } from '@lab/music-motion';
import { TicketService } from '@lab/server-connection';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { LanguageService } from '../../../../../core/language';
import { videoTextsFor } from '../texts';

/**
 * The videos a piece keeps: each with its length, size, where it came from and which pieces of the saved script play it. It can play one, put one behind the piece being edited, delete the ones
 * that no piece uses, and upload a video (saying whether it is for adults). What the server refuses is shown under the list in its own words.
 */
@Component({
  selector: 'app-backgrounds',
  imports: [AutoAnimateDirective],
  templateUrl: './backgrounds.html',
  styleUrl: './backgrounds.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Backgrounds {
  /** The piece on the server (its id). */
  readonly pieceId = input.required<string>();
  readonly clips = input.required<readonly PieceClip[]>();
  /** The video the piece being edited plays now, or empty. */
  readonly current = input('');
  readonly locked = input(false);
  /** The person chose a video to put behind the piece. */
  readonly use = output<string>();
  /** A video was uploaded or deleted: the list is read again. */
  readonly changed = output<void>();

  private readonly port = inject(ANIMATION);
  private readonly tickets = inject(TicketService);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = computed(() => videoTextsFor(this.lang).list);

  protected readonly adult = signal(false);
  protected readonly busy = signal(false);
  protected readonly problem = signal('');
  protected readonly playing = signal('');
  /** The server gives an address to play a video (the in-memory adapter has none). */
  protected readonly playable = computed(() => !!this.port.backgroundUrl);

  protected sourceText(c: PieceClip): string {
    return c.source.startsWith('generation:') ? this.t().generated : this.t().uploaded;
  }

  protected seconds(c: PieceClip): number {
    return Math.round(c.seconds * 100) / 100;
  }

  protected address(name: string): string {
    const url = this.port.backgroundUrl?.(this.pieceId(), name) ?? '';
    return url ? this.tickets.withTicket(url) : '';
  }

  protected toggle(name: string): void {
    this.playing.set(this.playing() === name ? '' : name);
  }

  protected setAdult(event: Event): void {
    this.adult.set((event.target as HTMLInputElement).checked);
  }

  /** Uploads the file chosen: its own name, up to 63 letters, digits, dots, hyphens or underscores. */
  protected upload(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    const upload = this.port.uploadPieceBackground;
    if (!file || !upload) return;
    const name = file.name.replace(/[^A-Za-z0-9._-]/g, '-').replace(/^[^A-Za-z0-9]+/, '').slice(-63);
    this.busy.set(true);
    this.problem.set('');
    upload.call(this.port, this.pieceId(), name, file, { adult: this.adult() }).subscribe({
      next: () => {
        this.busy.set(false);
        this.changed.emit();
      },
      error: (e) => {
        this.busy.set(false);
        this.problem.set(this.refusal(e));
      },
    });
  }

  protected remove(name: string): void {
    const remove = this.port.deletePieceBackground;
    if (!remove) return;
    this.busy.set(true);
    this.problem.set('');
    remove.call(this.port, this.pieceId(), name).subscribe({
      next: () => {
        this.busy.set(false);
        if (this.playing() === name) this.playing.set('');
        this.changed.emit();
      },
      error: (e) => {
        this.busy.set(false);
        this.problem.set(this.refusal(e));
      },
    });
  }

  private refusal(e: unknown): string {
    const t = this.t();
    if (e instanceof AnimationFailure) {
      if (e.code === 'content_not_allowed') return t.notAdult;
      if (e.kind === 'missing') return t.notKept;
      return t.failed(e.reason);
    }
    return t.failed(e instanceof Error ? e.message : String(e));
  }
}
