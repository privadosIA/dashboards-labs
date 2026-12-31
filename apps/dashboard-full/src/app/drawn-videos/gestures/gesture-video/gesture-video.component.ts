import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { prefersReducedMotion } from '@lab/motion-ui';

import { PictureQueue } from '../../picture/picture-queue';
import { GesturesApi } from '../gestures.api';

/**
 * A movement seen moving, silent and in a loop. `loop` plays by itself; `hover`, when pointed at or focused; `pick` plays by itself and
 * is pressed to be seen large. For a person who asked for less motion none starts alone: it is played with its button.
 *
 * The server draws one the first time it is asked for, which takes some seconds: they are asked one at a time, from the queue of the
 * screen, so that the other calls keep their connections, and until it comes the frame says that it is loading.
 */
@Component({
  selector: 'app-drawn-gesture-video',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, MatProgressBarModule],
  templateUrl: './gesture-video.component.html',
  styleUrl: './gesture-video.component.scss',
})
export class GestureVideoComponent {
  private readonly api = inject(GesturesApi);
  private readonly queue = inject(PictureQueue);

  /** The address as the server gives it; `null` while there is no picture. */
  readonly src = input<string | null>(null);
  /** What moves, for who does not see it. */
  readonly name = input.required<string>();
  readonly mode = input<'loop' | 'hover' | 'pick'>('loop');
  /** A `pick` one was pressed. */
  readonly pressed = output<void>();

  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');
  protected readonly still = prefersReducedMotion();
  /** The address of the video once it has come. */
  protected readonly url = signal<string | null>(null);
  protected readonly broken = signal(false);
  protected readonly playing = signal(false);
  protected readonly label = computed(() => {
    const name = this.name();
    if (this.mode() === 'pick') return $localize`:@@drawn.gesture.large:See large: ${name}:name:`;
    return this.playing() ? $localize`:@@drawn.gesture.pause:Pause: ${name}:name:` : $localize`:@@drawn.gesture.play:Play: ${name}:name:`;
  });

  constructor() {
    effect((cancel) => {
      const src = this.src();
      untracked(() => {
        this.url.set(null);
        this.broken.set(false);
        this.playing.set(false);
        if (!src) return;
        cancel(this.queue.ask(src, src, (url) => (url ? this.url.set(url) : this.broken.set(true)), () => this.api.video(src)));
      });
    });
  }

  /** Pointed at or focused; also asked by what holds the picture, so that the whole card plays it. */
  enter(): void {
    if (this.mode() === 'hover' && !this.still) this.play();
  }

  leave(): void {
    if (this.mode() === 'hover') this.video()?.nativeElement.pause?.();
  }

  protected press(): void {
    if (this.mode() === 'pick') {
      this.pressed.emit();
      return;
    }
    // a card that plays when pointed at is not paused by the click that touches it
    if (this.playing() && (this.mode() === 'loop' || this.still)) this.video()?.nativeElement.pause?.();
    else this.play();
  }

  private play(): void {
    this.video()?.nativeElement.play?.()?.catch(() => undefined);
  }
}
