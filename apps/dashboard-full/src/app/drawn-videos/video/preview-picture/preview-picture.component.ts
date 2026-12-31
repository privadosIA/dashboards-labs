import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, output, signal, untracked } from '@angular/core';
import { switchMap, timer } from 'rxjs';

import { DrawnVideosApi } from '../../drawn-videos.api';
import { FilmPlan } from '../../drawn-videos.types';
import { DrawnPictureComponent } from '../../picture/picture.component';

/** A plan that is not saved and the second of it to be seen. */
export interface PreviewRequest {
  plan: FilmPlan;
  t: number;
}

/** A moment after the last choice, so that the server is not asked for each letter typed. */
export const PREVIEW_DELAY_MS = 700;

/** The picture of a scene: the saved one, or how it would be with what is chosen and not saved yet. */
@Component({
  selector: 'app-drawn-preview-picture',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DrawnPictureComponent],
  templateUrl: './preview-picture.component.html',
  styleUrl: './preview-picture.component.scss',
})
export class PreviewPictureComponent {
  private readonly api = inject(DrawnVideosApi);

  readonly pieceId = input.required<string>();
  /** `null` is what is saved. */
  readonly request = input<PreviewRequest | null>(null);
  readonly address = input<string | null>(null);
  readonly version = input('');
  readonly alt = input('');
  /** What the server says the plan breaks; empty when it can be drawn. */
  readonly refused = output<string>();

  protected readonly url = signal('');
  protected readonly waiting = signal(false);
  /** The server did not draw it, and not because of the plan: the picture there was stays, and it is said. */
  protected readonly failed = signal(false);

  constructor() {
    effect((onCleanup) => {
      const request = this.request();
      if (!request) {
        untracked(() => {
          this.show('');
          this.waiting.set(false);
          this.failed.set(false);
          this.refused.emit('');
        });
        return;
      }
      untracked(() => {
        this.waiting.set(true);
        this.failed.set(false);
      });
      const asked = timer(PREVIEW_DELAY_MS)
        .pipe(switchMap(() => this.api.preview(untracked(this.pieceId), request.plan, request.t)))
        .subscribe({
          next: (picture) => {
            this.show(URL.createObjectURL(picture));
            this.waiting.set(false);
            this.refused.emit('');
          },
          error: (e: { status?: number; error?: { error?: { message?: string } } }) => {
            // the picture there was stays
            this.waiting.set(false);
            this.failed.set(e.status !== 422);
            this.refused.emit(e.status === 422 ? (e.error?.error?.message ?? '') : '');
          },
        });
      onCleanup(() => asked.unsubscribe());
    });
    inject(DestroyRef).onDestroy(() => this.show(''));
  }

  private show(url: string): void {
    const had = untracked(this.url);
    if (had) URL.revokeObjectURL?.(had);
    this.url.set(url);
  }
}
