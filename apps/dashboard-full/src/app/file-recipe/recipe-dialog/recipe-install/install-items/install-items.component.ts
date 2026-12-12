import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

import { ImportInstallPlan } from '../../../../core/api.models';
import { formatBytes } from '../../../../shared/format';
import { itemKey, verdictView } from '../install-plan';

/**
 * What the plan of an opened file would install or upgrade, what is already here, how much disk it takes against what is free and how the result
 * runs on this machine. It only tells: the decisions (licences, addresses, keys) and the button are the parent's.
 */
@Component({
  selector: 'app-install-items',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  templateUrl: './install-items.component.html',
  styleUrl: './install-items.component.scss',
})
export class InstallItemsComponent {
  readonly plan = input.required<ImportInstallPlan>();

  protected readonly key = itemKey;
  protected readonly bytes = formatBytes;
  protected readonly verdict = computed(() => verdictView(this.plan().verdict));
  /** What the plan takes against what is free, when the server said how much is free. */
  protected readonly disk = computed(() => {
    const p = this.plan();
    return { needs: formatBytes(p.disk_bytes), free: p.free_bytes === undefined ? '' : formatBytes(p.free_bytes) };
  });
}
