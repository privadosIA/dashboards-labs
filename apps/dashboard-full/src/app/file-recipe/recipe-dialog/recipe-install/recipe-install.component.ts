import { HttpErrorResponse } from '@angular/common/http';
import { LabWindowService } from '@lab/window-ui';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { ImportInstallItem, ImportInstallLicence, ImportInstallPlan, ImportInstallResponse } from '../../../core/api.models';
import { ApiService } from '../../../core/api.service';
import { ModelsStore } from '../../../core/models.store';
import { openLicence } from '../../../models/models-page/licence-dialog/licence-dialog.component';
import { InstallItemsComponent } from './install-items/install-items.component';
import { InstallDropComponent } from './install-drop/install-drop.component';
import { InstallProgressComponent } from './install-progress/install-progress.component';
import { canInstall, entryOfLicence, entryOfTerms, installRequest, itemKey, needsConfirm, urlsOf } from './install-plan';

/**
 * The plan to get what an opened file needs and this server lacks. It shows what the plan installs and then what only the person can decide:
 * the licences (read in full and accepted with their own tick), the addresses outside the catalog (confirmed one by one) and the keys that are missing.
 * Nothing is ticked for them and opening a file installs nothing.
 */
@Component({
  selector: 'app-recipe-install',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatCheckboxModule, MatIconModule, RouterLink, InstallItemsComponent, InstallProgressComponent, InstallDropComponent],
  templateUrl: './recipe-install.component.html',
  styleUrl: './recipe-install.component.scss',
})
export class RecipeInstallComponent {
  private readonly api = inject(ApiService);
  private readonly windows = inject(LabWindowService);
  private readonly store = inject(ModelsStore);

  readonly installId = input.required<string>();
  /** The plan the file gave; the one on screen is `current`, which is the plan made again once the person gave addresses. */
  readonly plan = input.required<ImportInstallPlan>();
  /** The person follows a link to another page: the dialog closes. */
  readonly leave = output<void>();
  /** Ask the dialog to send the file again: every download ended well, or the plan expired and the file has to be opened again. */
  readonly reread = output<void>();

  /** The licences the person read and ticked in the licence dialog. */
  protected readonly accepted = signal<ReadonlySet<string>>(new Set());
  /** The items outside the catalog whose address the person confirmed. */
  protected readonly confirmed = signal<ReadonlySet<string>>(new Set());
  /** A licence the catalog has no entry for: it cannot be shown here. */
  protected readonly noEntry = signal<ReadonlySet<string>>(new Set());
  protected readonly failed = signal<string | null>(null);
  protected readonly installing = signal(false);
  /** What the server started and what it left out. */
  protected readonly started = signal<ImportInstallResponse | null>(null);
  /** The plan lasts an hour: the server forgot it. */
  protected readonly expired = signal(false);
  protected readonly installError = signal<string | null>(null);
  /** Every download ended and not all of them well. */
  protected readonly someFailed = signal(false);

  /** The plan made again by `POST /api/import/plan` with the addresses given; null while none was given. */
  private readonly remade = signal<ImportInstallPlan | null>(null);
  protected readonly current = computed(() => this.remade() ?? this.plan());
  /** The addresses the person gave for the models the file only names, by file name, as typed: the ones the server took. Only shown; the server keeps them in the plan. */
  protected readonly given = signal<Readonly<Record<string, string>>>({});
  /** Why the server did not take an address (`skipped`), or what went wrong with the call, by file name. */
  protected readonly problems = signal<Readonly<Record<string, string>>>({});
  protected readonly planning = signal(false);

  protected readonly key = itemKey;
  /** The server could not read the licence: its terms have only the id as their name (or none at all). */
  protected unreadable(licence: ImportInstallLicence): boolean {
    return !licence.terms?.name || licence.terms.name === licence.id;
  }
  protected readonly outside = computed<ImportInstallItem[]>(() => this.current().install.filter(needsConfirm));
  protected readonly urls = urlsOf;
  protected readonly installable = computed(() => canInstall(this.current()));
  protected readonly programs = computed(() => this.current().install.filter((i) => i.kind === 'component').map((i) => i.name));

  constructor() {
    // another plan (the file was read again): what was decided and started belongs to the old one
    effect(() => {
      this.installId();
      this.accepted.set(new Set());
      this.confirmed.set(new Set());
      this.remade.set(null);
      this.given.set({});
      this.problems.set({});
      this.started.set(null);
      this.installError.set(null);
      this.someFailed.set(false);
      this.expired.set(false);
    });
  }

  /** Sends only what was ticked; the answer says what started and what was skipped, and the store follows the downloads. */
  protected async install(): Promise<void> {
    this.installing.set(true);
    this.installError.set(null);
    this.someFailed.set(false);
    try {
      const answer = await firstValueFrom(this.api.installImport(installRequest(this.installId(), this.current(), this.accepted(), this.confirmed())));
      await this.store.refresh().catch(() => undefined);
      this.started.set(answer);
    } catch (e) {
      const error = e as HttpErrorResponse;
      if (error.status === 404) this.expired.set(true);
      else this.installError.set(error.error?.error?.message ?? $localize`:@@recipe.install.failed:The install could not be started.`);
    } finally {
      this.installing.set(false);
    }
  }

  /**
   * The person gave an address for a model the file only names: the plan is made again with it. Only this address goes: the server keeps the plan made again under the same id, with the
   * ones given before. One it did not take stays unresolved, with its reason, and can be given again.
   */
  protected async giveAddress(file: string, url: string): Promise<void> {
    this.planning.set(true);
    this.problems.update((p) => Object.fromEntries(Object.entries(p).filter(([name]) => name !== file)));
    try {
      const answer = await firstValueFrom(this.api.planImport(this.installId(), { [file]: url }));
      const skipped = Object.fromEntries(answer.skipped.map((s) => [s.item, s.reason]));
      this.remade.set(answer.install);
      if (!(file in skipped)) this.given.update((g) => ({ ...g, [file]: url }));
      this.problems.update((p) => ({ ...p, ...skipped }));
    } catch (e) {
      const error = e as HttpErrorResponse;
      if (error.status === 404) this.expired.set(true);
      else {
        const why = error.error?.error?.message ?? $localize`:@@recipe.address.failed:The plan could not be made again with that address.`;
        this.problems.update((p) => ({ ...p, [file]: why }));
      }
    } finally {
      this.planning.set(false);
    }
  }

  /**
   * The person takes back an address they gave: an empty address for that file name, and the plan answered replaces the one on screen. The model is unresolved again with its field (and with
   * the address the recipe brought, if it had one), and what the person had confirmed for it goes. A `400` (the file is already on the server) is told under the model, which stays as it was.
   * Changing an address is taking it back and giving another.
   */
  protected async takeBackAddress(item: ImportInstallItem): Promise<void> {
    const file = item.name;
    this.planning.set(true);
    this.problems.update((p) => Object.fromEntries(Object.entries(p).filter(([name]) => name !== file)));
    try {
      const answer = await firstValueFrom(this.api.planImport(this.installId(), { [file]: '' }));
      this.remade.set(answer.install);
      this.given.update((g) => Object.fromEntries(Object.entries(g).filter(([name]) => name !== file)));
      const kept = new Set(answer.install.install.map(itemKey));
      this.confirmed.update((c) => new Set([...c].filter((key) => kept.has(key))));
      this.problems.update((p) => ({ ...p, ...Object.fromEntries(answer.skipped.map((s) => [s.item, s.reason])) }));
    } catch (e) {
      const error = e as HttpErrorResponse;
      if (error.status === 404) this.expired.set(true);
      else this.problems.update((p) => ({ ...p, [file]: error.error?.error?.message ?? $localize`:@@recipe.address.takeBackFailed:The address could not be taken back.` }));
    } finally {
      this.planning.set(false);
    }
  }

  /** Every download ended: well, the file is read again; badly, it stays as it is and says so. */
  protected finished(allWell: boolean): void {
    if (allWell) this.reread.emit();
    else this.someFailed.set(true);
  }

  /** Opens the whole terms of the licence; only the tick inside the dialog accepts it here. */
  protected async read(licence: ImportInstallLicence): Promise<void> {
    const licenceId = licence.id;
    this.failed.set(null);
    // the plan carries the terms; an older server does not, and then the catalog is asked for an entry with that licence
    let entry = entryOfTerms(licence);
    if (!entry) {
      try {
        entry = entryOfLicence((await firstValueFrom(this.api.getCatalog())).entries, this.current(), licenceId) ?? null;
      } catch {
        this.failed.set($localize`:@@recipe.install.catalogFailed:The catalog could not be read, so the licence cannot be shown.`);
        return;
      }
    }
    if (!entry) {
      this.noEntry.update((s) => new Set(s).add(licenceId));
      return;
    }
    const agreed = await firstValueFrom(openLicence(this.windows, entry, { acceptOnly: true }));
    if (agreed === licenceId) this.accepted.update((s) => new Set(s).add(licenceId));
  }

  protected takeBackLicence(licenceId: string): void {
    this.accepted.update((s) => {
      const next = new Set(s);
      next.delete(licenceId);
      return next;
    });
  }

  protected confirm(item: ImportInstallItem, on: boolean): void {
    this.confirmed.update((s) => {
      const next = new Set(s);
      if (on) next.add(itemKey(item));
      else next.delete(itemKey(item));
      return next;
    });
  }
}
