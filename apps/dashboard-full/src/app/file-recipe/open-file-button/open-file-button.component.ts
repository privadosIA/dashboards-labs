import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

import { OPENABLE_ACCEPT } from '../openable';

/** "Open a file": a button that chooses a picture, a video, a song or a 3D model Veritmo made and says which. What is done with it is up to the caller (the recipe dialog opens it). */
@Component({
  selector: 'app-open-file-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './open-file-button.component.html',
  styleUrl: './open-file-button.component.scss',
})
export class OpenFileButtonComponent {
  /** `text` for the rail, `stroked` for a toolbar. */
  readonly appearance = input<'text' | 'stroked'>('stroked');
  /** The label disappears (the rail folded away) and only the icon is left. */
  readonly iconOnly = input(false);
  readonly chosen = output<File>();
  protected readonly accept = OPENABLE_ACCEPT;

  protected pick(input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = '';
    if (file) this.chosen.emit(file);
  }
}
