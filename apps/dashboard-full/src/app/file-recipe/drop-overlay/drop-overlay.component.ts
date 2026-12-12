import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

import { FileDropService } from '../file-drop.service';

/** What the window says while a file is dragged over it: dropping it opens its recipe. It does not catch the pointer, the window's own listeners do. */
@Component({
  selector: 'app-drop-overlay',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  templateUrl: './drop-overlay.component.html',
  styleUrl: './drop-overlay.component.scss',
})
export class DropOverlayComponent {
  protected readonly drop = inject(FileDropService);
}
