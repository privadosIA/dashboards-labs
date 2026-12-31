import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

/** A command the server gives, as it gives it, with a button that copies it. The card never builds one. */
@Component({
  selector: 'app-command-box',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './command-box.component.html',
  styleUrl: './command-box.component.scss',
})
export class CommandBoxComponent {
  readonly command = input.required<string>();
  readonly copied = signal(false);

  protected async copy(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(this.command());
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    } catch {
      this.copied.set(false); // the command is on screen: it can be selected by hand
    }
  }
}
