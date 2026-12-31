import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

import { ActivityService } from '../../core/activity.service';

/** Why the buttons are dimmed: what is being done, and that they come back when it ends. */
@Component({
  selector: 'app-busy-line',
  imports: [MatIconModule, RouterLink],
  templateUrl: './busy-line.component.html',
  styleUrl: './busy-line.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BusyLineComponent {
  protected readonly activity = inject(ActivityService);
}
