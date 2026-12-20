import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';

import { ShareService } from '../../core/share.service';

/**
 * Share a picture or a video of a project. It goes out without the recipe it carries (the prompt, the models, the settings stay private), and the menu
 * offers the original for the person who wants to hand over how it was made.
 */
@Component({
  selector: 'app-share-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, MatMenuModule],
  templateUrl: './share-menu.component.html',
  styleUrl: './share-menu.component.scss',
})
export class ShareMenuComponent {
  protected readonly sharer = inject(ShareService);
  /** The address of the file, with the media ticket it already carries. */
  readonly url = input.required<string>();
  /** The name the file is shared under; empty takes it from the address. */
  readonly name = input<string>('');
  /** `icon` for a toolbar of icons, `stroked` for a labelled button. */
  readonly appearance = input<'icon' | 'stroked'>('stroked');
  /** Prefix of the test ids of the button and its two items. */
  readonly testid = input<string>('share');
  /** Whether the labelled button takes the page's `touch` size (the result of Create does). */
  readonly touch = input<boolean>(false);
}
