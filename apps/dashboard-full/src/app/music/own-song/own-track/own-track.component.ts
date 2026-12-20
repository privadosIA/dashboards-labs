import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

import { Track } from '../../../core/api.models';

/**
 * A track that is a song the person brought: nothing to describe or generate, so the track form is replaced by what the project keeps of it (the file, the title and the
 * lyrics). The song itself is in the results below, with its music video.
 */
@Component({
  selector: 'app-own-track',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  templateUrl: './own-track.component.html',
  styleUrl: './own-track.component.scss',
})
export class OwnTrackComponent {
  readonly track = input.required<Track>();
}
