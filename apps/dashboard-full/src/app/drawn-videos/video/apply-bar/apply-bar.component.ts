import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';

/** The changes not applied yet and what applying them takes; it stays at the foot of the screen. */
@Component({
  selector: 'app-drawn-apply-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatProgressBarModule],
  templateUrl: './apply-bar.component.html',
  styleUrl: './apply-bar.component.scss',
})
export class ApplyBarComponent {
  /** How many scenes are changed. */
  readonly count = input.required<number>();
  /** The letter of the whole video is changed: all of it is drawn again. */
  readonly letter = input(false);
  /** Minutes drawing the video takes, when the look and the length are known. The whole time is the server's to say. */
  readonly drawMinutes = input<number | null>(null);
  readonly sending = input(false);
  readonly apply = output<void>();
  readonly discard = output<void>();
}
