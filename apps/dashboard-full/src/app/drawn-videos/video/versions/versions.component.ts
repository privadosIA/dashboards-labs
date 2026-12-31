import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { clockOf, partOf, stateLabel, videoState } from '../../drawn-text';
import { DrawnVideosApi } from '../../drawn-videos.api';
import { DrawnPiece } from '../../drawn-videos.types';
import { isVertical } from '../../format';

/** The videos of one song that are read to find those made from this one. */
const OF_A_SONG = 500;

/** The video this one was made from, while there is one, and those made from this one. */
@Component({
  selector: 'app-drawn-versions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, RouterLink],
  templateUrl: './versions.component.html',
  styleUrl: './versions.component.scss',
})
export class VideoVersionsComponent {
  private readonly api = inject(DrawnVideosApi);

  readonly piece = input.required<DrawnPiece>();

  /** `null` for a video made from none, or from one that was deleted: nothing is said of it. */
  protected readonly source = signal<DrawnPiece | null>(null);
  private readonly made = signal<DrawnPiece[]>([]);
  private readonly id = computed(() => this.piece().id);

  protected readonly from = computed(() => {
    const source = this.source();
    const part = partOf(this.piece());
    return source && { id: source.id, upright: isVertical(source), span: part ? { from: clockOf(part.from), to: clockOf(part.to) } : null };
  });
  protected readonly versions = computed(() =>
    this.made().map((v) => {
      const part = partOf(v);
      const state = videoState(v);
      return {
        id: v.id,
        upright: isVertical(v),
        span: part ? `${clockOf(part.from)} – ${clockOf(part.to)}` : '',
        state: state === 'done' ? '' : stateLabel(state),
      };
    }),
  );

  constructor() {
    effect(() => {
      this.id();
      untracked(() => void this.read(this.piece()));
    });
  }

  private async read(piece: DrawnPiece): Promise<void> {
    this.source.set(null);
    this.made.set([]);
    const from = piece.version_of?.id;
    const source = from ? await firstValueFrom(this.api.piece(from)).catch(() => null) : null;
    const song = piece.source;
    const list = song ? await firstValueFrom(this.api.list({ look: 'any', project: song.project, track_id: song.track_id, variant: song.variant, limit: OF_A_SONG })).catch(() => null) : null;
    // another video may be on the page by now
    if (piece.id !== this.id()) return;
    this.source.set(source);
    this.made.set((list?.items ?? []).filter((p) => p.version_of?.id === piece.id));
  }
}
