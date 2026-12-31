import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

import { Problem } from '../drawn-errors';

/** What went wrong, said to the person first; the server's own words stay folded below. */
@Component({
  selector: 'app-drawn-problem',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  templateUrl: './problem.component.html',
  styleUrl: './problem.component.scss',
})
export class DrawnProblemComponent {
  readonly problem = input.required<Problem>();
}
