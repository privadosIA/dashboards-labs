import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { ConnectionService } from '@lab/server-connection';
import { LabWindowService } from '@lab/window-ui';
import { firstValueFrom } from 'rxjs';

import type { CatalogEntry, CatalogLicence, ModelFit, ModelFitReason } from '../../core/api.models';
import { ApiService } from '../../core/api.service';
import { openLicence } from '../../models/models-page/licence-dialog/licence-dialog.component';
import { commercialWord, fitIcon, fitWord, isAgeJudge, reasonText, reasonsOf, setupLink, unacceptedLicenceId } from './model-fit';

/**
 * What a model does on this machine: the state with an icon and a word (never colour alone), the reasons the server gives in the page's language, the link that
 * installs a missing program, the link to Settings > Assistant when no model checks age, and, for a model already on disk whose licence nobody accepted, the
 * button that reads the licence and accepts it right there. It is a warning: it never disables anything.
 */
@Component({
  selector: 'app-model-fit',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, RouterLink],
  templateUrl: './model-fit.component.html',
  styleUrl: './model-fit.component.scss',
})
export class ModelFitComponent {
  private readonly api = inject(ApiService);
  private readonly windows = inject(LabWindowService);
  private readonly conn = inject(ConnectionService);

  readonly fit = input<ModelFit | undefined>();
  /** The file is on disk: the state reads "Installed · …". */
  readonly installed = input(false);
  /** The name the licence window shows. */
  readonly name = input('');
  /** The licence terms, when the model carries them; without them the licence cannot be read here. */
  readonly licence = input<CatalogLicence | undefined>();
  /** Only the first reason (a selector row has no room for more). */
  readonly compact = input(false);
  /** Reasons the page says once for the whole list (`unknown_requirements` of a hundred files), so the row keeps its label and not the explanation. */
  readonly omit = input<readonly string[]>([]);
  /** The licence was accepted: the owner of the data reads it again. */
  readonly accepted = output<string>();

  protected readonly failed = signal('');
  protected readonly busy = signal(false);
  protected readonly status = computed(() => this.fit()?.status ?? 'unknown');
  protected readonly icon = computed(() => fitIcon(this.status()));
  protected readonly word = computed(() => fitWord(this.status(), this.installed(), reasonsOf(this.fit())));
  /** The licence the state says nobody accepted, and which can be read here only when its terms came with the model. */
  protected readonly licenceId = computed(() => unacceptedLicenceId(this.fit()));
  protected readonly canAccept = computed(() => !!this.licenceId() && !!this.licence()?.id);
  protected readonly commercial = computed(() => (this.licenceId() ? commercialWord(this.licence()) : null));
  protected readonly reasons = computed(() => {
    const all = reasonsOf(this.fit()).filter((r) => r.code !== 'licence_unaccepted' && !this.omit().includes(r.code));
    return this.compact() ? all.slice(0, 1) : all;
  });

  protected text(r: ModelFitReason): string {
    return reasonText(r);
  }
  protected setup(r: ModelFitReason): string | null {
    return setupLink(r, this.conn.server());
  }
  protected age(r: ModelFitReason): boolean {
    return isAgeJudge(r);
  }
  protected severityIcon(r: ModelFitReason): string {
    return r.severity === 'blocks' ? 'block' : r.severity === 'warn' ? 'warning' : 'info';
  }

  /** Reads the licence and, once the person accepts it there, records the acceptance; the server is then asked again by whoever listens to `accepted`. */
  protected async read(): Promise<void> {
    const licence = this.licence();
    if (!licence?.id || this.busy()) return;
    this.failed.set('');
    const entry = { id: licence.id, name: this.name() || licence.name || licence.id, kind: 'model', description: '', size_bytes: 0, files: [], installed: true, licence, licence_id: licence.id } as CatalogEntry;
    const agreed = await firstValueFrom(openLicence(this.windows, entry, { acceptOnly: true }));
    if (!agreed) return;
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.acceptLicence(agreed));
      this.accepted.emit(agreed);
    } catch (e) {
      const why = ((e as HttpErrorResponse).error as { error?: { message?: string } } | undefined)?.error?.message;
      this.failed.set(why ?? $localize`:@@fit.acceptFailed:The licence could not be accepted.`);
    } finally {
      this.busy.set(false);
    }
  }
}
