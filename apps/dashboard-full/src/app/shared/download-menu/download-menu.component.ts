import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';

import { SaveLinkDirective } from '../save-link/save-link.directive';
import { stripUrl } from '../strip-url';

/**
 * Download a picture or a video of a project: the file as the project keeps it, or a copy without the recipe it carries (`?strip=true`, for sharing).
 * The browser does the download, so nothing goes through the app. Songs, covers and 3D models keep their plain link: the server writes no recipe in them.
 * Its links save a file at another origin from memory (see `SaveLinkDirective`).
 */
@Component({
  selector: 'app-download-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, MatMenuModule, SaveLinkDirective],
  templateUrl: './download-menu.component.html',
  styleUrl: './download-menu.component.scss',
})
export class DownloadMenuComponent {
  /** The address of the file, with the media ticket it already carries. */
  readonly url = input.required<string>();
  /** The name the file is saved under; empty lets the browser take it from the address. */
  readonly name = input<string>('');
  /** `icon` for a toolbar of icons, `stroked` for a labelled button. */
  readonly appearance = input<'icon' | 'stroked'>('stroked');
  /** The name of the file shown on the button (the run monitor shows it); empty shows "Download". */
  readonly label = input<string>('');
  /** Prefix of the test ids of the button and its two items. */
  readonly testid = input<string>('download');

  protected readonly stripped = computed(() => stripUrl(this.url()));

}
