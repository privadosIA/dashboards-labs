import { ChangeDetectionStrategy, Component, inject, input, model } from '@angular/core';
import { LabWindow } from '@lab/window-ui';
import type { PreviewVideoItem, SongMap } from '@lab/animation-core';
import { FrameHost, PreviewClock, Transport, type ScenePage } from '@lab/motion-editor';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';

/**
 * The preview in a window of its own (`@lab/window-ui`): moved by its bar, resized by its corner, maximized. It draws the same pages
 * from the same clock as the small preview on the page, so closing it leaves the playhead and the playing state where they were. It closes with
 * the X, Esc or a click on the dark area.
 */
@Component({
  selector: 'app-preview-modal',
  imports: [FrameHost, LabWindow, Transport],
  templateUrl: './preview-modal.html',
  styleUrl: './preview-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreviewModal {
  readonly open = model(false);
  readonly pages = input.required<readonly ScenePage[]>();
  /** The video track under the pages, and the design's background colour at the playhead. */
  readonly video = input<readonly PreviewVideoItem[]>([]);
  readonly background = input('');
  /** Where the 3D pieces are (they have no page). */
  readonly sceneSpans = input<readonly { readonly start: number; readonly end: number }[]>([]);
  readonly clock = input.required<PreviewClock>();
  readonly songMap = input.required<Pick<SongMap, 'beats' | 'beatBase' | 'sections'>>();

  protected readonly t = textsFor(inject(LanguageService).lang).editor;
}
