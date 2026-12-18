import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';

import { KindFilterStore } from '../../core/kind-filter.store';

/**
 * The line a list shows when the chosen kinds leave it empty: how many rows they hide and a way to clear them. One component for every window, so each says it
 * the same way. It draws nothing when the kinds hide nothing.
 */
@Component({
  selector: 'app-kind-hidden',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule],
  templateUrl: './kind-hidden.component.html',
  styleUrl: './kind-hidden.component.scss',
})
export class KindHiddenComponent {
  protected readonly kinds = inject(KindFilterStore);

  /** How many rows the chosen kinds hide. */
  readonly count = input.required<number>();
  /** What the rows are, in the plural: projects or runs. */
  readonly what = input<'projects' | 'runs'>('projects');
}
