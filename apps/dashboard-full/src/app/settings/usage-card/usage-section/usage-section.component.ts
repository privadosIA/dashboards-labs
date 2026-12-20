import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

import { UsageSection, UsageStore } from '../usage.store';

/**
 * A part of the Costs card that folds: its heading is the button, and what it holds stays in the page when folded (so the prices keep what was typed and not saved) but is
 * out of the layout, out of the tab order and out of the reading order. Which sections are open lives in the store, which is also what opens the prices when the
 * "No price" tile points at a model.
 */
@Component({
  selector: 'app-usage-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  templateUrl: './usage-section.component.html',
  styleUrl: './usage-section.component.scss',
})
export class UsageSectionComponent {
  private readonly store = inject(UsageStore);

  /** Which part of the card this is. */
  readonly key = input.required<UsageSection>();
  readonly heading = input.required<string>();

  protected readonly open = computed(() => this.store.sections()[this.key()]);

  protected toggle(): void {
    this.store.toggleSection(this.key());
  }
}
