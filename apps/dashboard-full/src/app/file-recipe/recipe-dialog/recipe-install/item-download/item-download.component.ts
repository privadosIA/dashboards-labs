import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { ItemRow, downloadView } from '../install-plan';

/**
 * The Download button of one item of the plan and, once pressed, how its download goes in its place: waiting, the progress with the way to cancel it, done, or why it failed with the button again.
 * While the button is off, the reason is written under it. It only asks: the download is the parent's.
 */
@Component({
  selector: 'app-item-download',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './item-download.component.html',
  styleUrl: './item-download.component.scss',
  host: { '[class.wide]': "row().state === 'queued' || row().state === 'running'" },
})
export class ItemDownloadComponent {
  readonly row = input.required<ItemRow>();
  /** The host the file comes from, named on the button of a file outside the catalog. */
  readonly host = input<string>();
  readonly go = output<void>();
  /** The person stops the download that is running. */
  readonly cancel = output<void>();

  protected readonly view = downloadView;
}
