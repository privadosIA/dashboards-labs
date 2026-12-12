import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { map, Observable } from 'rxjs';

import type { CatalogEntry, CatalogLicence } from '../../../core/api.models';
import { catalogName } from '../../../core/catalog-text';
import { linkify } from './linkify';

export interface LicenceDialogData {
  entry: CatalogEntry;
  /** The licence is only accepted here, and what needs it is installed later (the plan of an opened file): the button does not say it downloads. */
  acceptOnly?: boolean;
}

/**
 * The licence of a catalog entry that needs the person's explicit acceptance (Ideogram 4.6, MiniMax H3, Krea 2, FLUX.1 Kontext…), shown whole
 * above the button that downloads it: the licence with its version, the territory, the acceptable-use policy and how to ask for a licence elsewhere. The button stays disabled until the person ticks that they accept it; the dialog closes with the licence's
 * `id` only then, and that id is what the download sends back as `accept_licence`.
 */
@Component({
  selector: 'app-licence-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule, MatButtonModule, MatCheckboxModule],
  templateUrl: './licence-dialog.component.html',
  styleUrl: './licence-dialog.component.scss',
})
export class LicenceDialogComponent {
  protected readonly data = inject<LicenceDialogData>(MAT_DIALOG_DATA);
  protected readonly accepted = signal(false);
  protected readonly name = computed(() => catalogName(this.data.entry));
  protected readonly licence = computed<CatalogLicence>(() => this.data.entry.licence ?? {});
  /** What the licence says about commercial use, in words. */
  protected readonly commercial = computed(() => {
    switch (this.licence().commercial) {
      case 'yes':
        return $localize`:@@licence.commercial.yes:Commercial use is allowed.`;
      case 'conditions':
        return $localize`:@@licence.commercial.conditions:Commercial use is allowed with conditions.`;
      case 'no':
        return $localize`:@@licence.commercial.no:Commercial use is not allowed.`;
      default:
        return $localize`:@@licence.commercial.unknown:Whether commercial use is allowed is not confirmed.`;
    }
  });
  /** The sentence that says how to ask the licensor for a licence, with its web address as a link. */
  protected readonly request = computed(() => linkify(this.licence().request ?? ''));
  /** The licence comes with a territory or a policy: the person accepts all of it together, and the checkbox says so. */
  protected readonly joint = computed(() => !!(this.licence().territory || this.licence().policy || this.licence().policy_url));
  protected readonly confirmId = computed(() => this.licence().id ?? this.data.entry.licence_id ?? '');
}

/** Opens the dialog; emits the licence id when the person accepted and confirmed, and `null` when they closed it without. */
export function openLicence(dialog: MatDialog, entry: CatalogEntry, options: { acceptOnly?: boolean } = {}): Observable<string | null> {
  return dialog
    .open<LicenceDialogComponent, LicenceDialogData, string>(LicenceDialogComponent, { data: { entry, acceptOnly: options.acceptOnly }, autoFocus: 'first-tabbable', maxWidth: '95vw', width: '520px' })
    .afterClosed()
    .pipe(map((id) => id ?? null));
}
