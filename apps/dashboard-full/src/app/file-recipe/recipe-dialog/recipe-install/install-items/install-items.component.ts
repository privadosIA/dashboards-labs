import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';

import { ImportInstallItem, ImportInstallPlan } from '../../../../core/api.models';
import { formatBytes } from '../../../../shared/format';
import { ItemDownloadComponent } from '../item-download/item-download.component';
import { ItemRow, itemKey, verdictView } from '../install-plan';

/**
 * What the plan of an opened file would install or upgrade, what is already here, how much disk it takes against what is free and how the result
 * runs on this machine. Each model has its own Download button and, once pressed, its progress in its own line; the decisions (licences, addresses, keys)
 * and the download itself are the parent's. A program is never installed from here: its line links to the Environment page.
 */
@Component({
  selector: 'app-install-items',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, MatTooltipModule, RouterLink, ItemDownloadComponent],
  templateUrl: './install-items.component.html',
  styleUrl: './install-items.component.scss',
})
export class InstallItemsComponent {
  readonly plan = input.required<ImportInstallPlan>();
  /** By item key: whether its Download can be pressed and how its download goes. An item with no row has no button. */
  readonly rows = input<Readonly<Record<string, ItemRow>>>({});
  /** The person pressed Download on this item. */
  readonly download = output<ImportInstallItem>();
  /** The person pressed Cancel the download on this item. */
  readonly cancel = output<ImportInstallItem>();
  /** The person follows the link to the Environment page: the dialog closes. */
  readonly leave = output<void>();

  protected readonly key = itemKey;
  /** What a file is for in the workflow that named it, in words; a role the page does not know is shown as the server wrote it. */
  protected roleName(role: string): string {
    switch (role) {
      case 'lora':
        return $localize`:@@recipe.install.role.lora:LoRA`;
      case 'vae':
        return $localize`:@@recipe.install.role.vae:VAE`;
      case 'text_encoder':
        return $localize`:@@recipe.install.role.textEncoder:text encoder`;
      case 'diffusion_model':
        return $localize`:@@recipe.install.role.diffusionModel:diffusion model`;
      case 'checkpoint':
        return $localize`:@@recipe.install.role.checkpoint:checkpoint`;
      default:
        return role;
    }
  }
  /** The page of a licence, only when it is a web address. */
  protected link(url: string | undefined): string | null {
    return url && /^https?:\/\//i.test(url) ? url : null;
  }
  protected readonly bytes = formatBytes;
  protected readonly verdict = computed(() => verdictView(this.plan().verdict));
  /** What the plan takes against what is free, when the server said how much is free. */
  protected readonly disk = computed(() => {
    const p = this.plan();
    return { needs: formatBytes(p.disk_bytes), free: p.free_bytes === undefined ? '' : formatBytes(p.free_bytes) };
  });
}
