import { DownloadMenuComponent } from '../../shared/download-menu/download-menu.component';
import { ShareMenuComponent } from '../../shared/share-menu/share-menu.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { LAB_WINDOW_DATA, LabWindowClose, setWindowTitle } from '@lab/window-ui';
import { MatIconModule } from '@angular/material/icon';

import { ManifestImage } from '../../core/api.models';

export interface LightboxData {
  images: ManifestImage[];
  index: number;
  urlOf: (img: ManifestImage) => string;
}

/**
 * Print lightbox: one image large with its full reproducibility caption
 * (seed, prompt, model, sampler/steps) and keyboard navigation.
 */
@Component({
  selector: 'app-gallery-lightbox',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LabWindowClose, MatButtonModule, MatIconModule, DownloadMenuComponent, ShareMenuComponent],
  templateUrl: './gallery-lightbox.component.html',
  styleUrl: './gallery-lightbox.component.scss',
  host: {
    '(document:keydown.arrowright)': 'next()',
    '(document:keydown.arrowleft)': 'prev()',
  },
})
export class GalleryLightboxComponent {
  protected readonly data = inject<LightboxData>(LAB_WINDOW_DATA);
  protected readonly index = signal(this.data.index);
  protected readonly img = computed(() => this.data.images[this.index()]);
  protected readonly windowTitle = setWindowTitle(computed(() => this.img().scene_id));
  protected readonly url = computed(() => this.data.urlOf(this.img()));

  protected next(): void {
    this.index.update((i) => Math.min(i + 1, this.data.images.length - 1));
  }

  protected prev(): void {
    this.index.update((i) => Math.max(i - 1, 0));
  }
}
