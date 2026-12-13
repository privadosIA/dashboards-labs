import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';

import { formatSeconds } from '../../../../core/format';
import { LanguageService } from '../../../../core/language';
import { textsFor } from '../../../../core/texts';
import type { ChopPiece, PieceAudio } from '../../../../port/model';

/**
 * The sound of one piece of the chop, to hear it next to its lines. It is a native `<audio>` (play, pause, seek and the keyboard come with it) and says the time of the song the sound is at,
 * which the window reads to light the line being sung. It plays nothing by itself, stops and starts over when the piece or its limits change (the file is another sound after a split or a join), and
 * says in words when the sound cannot be played. It never changes a text.
 */
@Component({
  selector: 'lab-piece-player',
  templateUrl: './piece-player.html',
  styleUrl: './piece-player.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PiecePlayer {
  readonly piece = input.required<ChopPiece>();
  /** The sound to play, or null when the piece has none. */
  readonly audio = input.required<PieceAudio | null>();

  private readonly el = viewChild<ElementRef<HTMLAudioElement>>('audio');
  protected readonly t = textsFor(inject(LanguageService).lang).chop.adjust.player;
  protected readonly format = formatSeconds;

  /** The time of the song the sound is at, or null until it has played or been moved. */
  readonly songTime = signal<number | null>(null);
  protected readonly failed = signal(false);
  /** The moment of the song where a played stretch stops, or null when the sound plays on. */
  private stopAt: number | null = null;

  /** The address to play: Angular does not sanitize the `src` of an `<audio>`, so a `data:` tone goes through as it is. */
  protected readonly src = computed(() => this.audio()?.url ?? '');

  /** What makes the sound another one: its address and the limits of the piece. */
  private readonly key = computed(() => `${this.audio()?.url ?? ''}|${this.piece().start}|${this.piece().end}`);

  constructor() {
    // A different piece, other limits or another address is another sound: stop, start over and read it again (the server answers a sound with `no-cache`).
    effect(() => {
      const key = this.key();
      untracked(() => this.restart(key));
    });
  }

  private restart(key: string): void {
    this.songTime.set(null);
    this.failed.set(false);
    this.stopAt = null;
    const a = this.el()?.nativeElement;
    if (!a || key.startsWith('|')) return;
    a.pause();
    if (a.getAttribute('src')) a.load();
  }

  /** Plays the piece from the moment of the song given (a line's start), never before the piece's own start. */
  playFrom(songSeconds: number): void {
    const a = this.el()?.nativeElement;
    if (!a) return;
    this.stopAt = null;
    a.currentTime = Math.max(0, songSeconds - this.piece().start);
    this.songTime.set(this.piece().start + a.currentTime);
    void a.play().catch(() => undefined); // a refusal comes as the element's own error event
  }

  /** Takes the sound to a moment of the song without playing it (a press on the strip of a line's times). */
  seekTo(songSeconds: number): void {
    const a = this.el()?.nativeElement;
    if (!a) return;
    this.stopAt = null;
    a.currentTime = Math.max(0, songSeconds - this.piece().start);
    this.songTime.set(this.piece().start + a.currentTime);
  }

  /** Plays only the stretch between two moments of the song and stops at the end of it, to hear whether the times of a line are right. */
  playRange(from: number, to: number): void {
    this.playFrom(from);
    this.stopAt = to;
  }

  protected onTime(): void {
    const a = this.el()?.nativeElement;
    if (!a) return;
    const now = this.piece().start + a.currentTime;
    this.songTime.set(now);
    if (this.stopAt !== null && now >= this.stopAt) {
      this.stopAt = null;
      a.pause();
    }
  }

  protected onError(): void {
    this.failed.set(true);
  }
}
