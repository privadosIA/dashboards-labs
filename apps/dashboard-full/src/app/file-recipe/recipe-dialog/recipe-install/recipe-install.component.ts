import { NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { LabWindowService } from '@lab/window-ui';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { DownloadState, ImportInstallItem, ImportInstallLicence, ImportInstallPlan, ImportNeed } from '../../../core/api.models';
import { ApiService } from '../../../core/api.service';
import { EnvironmentStore } from '../../../core/environment.store';
import { ModelsStore } from '../../../core/models.store';
import { openLicence } from '../../../models/models-page/licence-dialog/licence-dialog.component';
import { InstallItemsComponent } from './install-items/install-items.component';
import { InstallDropComponent } from './install-drop/install-drop.component';
import { ItemDownloadComponent } from './item-download/item-download.component';
import { formatBytes } from '../../../shared/format';
import { FindSite, ItemRow, entryOfLicence, entryOfTerms, installRequest, itemKey, needsConfirm, sourcesOf, urlsOf } from './install-plan';

/** A download that has not ended. */
const ACTIVE: DownloadState[] = ['queued', 'running'];

/**
 * The plan to get what an opened file needs and this server lacks. It shows what the plan installs, each model with its own Download button and its progress
 * in its line, and then what only the person can decide: the licences (read in full and accepted with their own tick) and the keys that are missing.
 * A file outside the catalog keeps one card from the moment it is missing to the end of its download: the address, its licence, Download (which is the person's
 * confirmation of that address, shown in the card) and Back to change the address. A model is not downloaded until its licence is accepted.
 * Nothing is accepted for them and opening a file installs nothing.
 */
@Component({
  selector: 'app-recipe-install',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, MatButtonModule, MatIconModule, MatTooltipModule, RouterLink, InstallItemsComponent, InstallDropComponent, ItemDownloadComponent],
  templateUrl: './recipe-install.component.html',
  styleUrl: './recipe-install.component.scss',
})
export class RecipeInstallComponent {
  private readonly api = inject(ApiService);
  private readonly windows = inject(LabWindowService);
  private readonly store = inject(ModelsStore);
  private readonly env = inject(EnvironmentStore);

  readonly installId = input.required<string>();
  /** The plan the file gave; the one on screen is `current`, which is the plan made again once the person gave addresses. */
  readonly plan = input.required<ImportInstallPlan>();
  /** The person follows a link to another page: the dialog closes. */
  readonly leave = output<void>();
  /** Ask the dialog to send the file again: every download ended well, or the plan expired and the file has to be opened again. */
  readonly reread = output<void>();
  /** The scenes.yaml the server made with the installed equivalents the person chose: the one *Create the project* sends from then on. */
  readonly again = output<string>();

  /** The licences the person read and ticked in the licence dialog. */
  protected readonly accepted = signal<ReadonlySet<string>>(new Set());
  /** A licence the catalog has no entry for: it cannot be shown here. */
  protected readonly noEntry = signal<ReadonlySet<string>>(new Set());
  protected readonly failed = signal<string | null>(null);
  /** The items whose Download was pressed and is on its way to the server, by item key. */
  private readonly starting = signal<ReadonlySet<string>>(new Set());
  /** The downloads started from here, by item key: followed through the models store. Kept when the file is read again, so a download that goes on keeps its line. */
  private readonly mine = signal<Readonly<Record<string, string>>>({});
  /** Why an item did not start, by item key. */
  private readonly itemErrors = signal<Readonly<Record<string, string>>>({});
  /** The downloads whose end was already told. */
  private said = '';
  /** The plan lasts an hour: the server forgot it. */
  protected readonly expired = signal(false);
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
  /** What Search found, by file name. Asked only when the person presses Search; cleared with the plan. */
  protected readonly found = signal<Readonly<Record<string, ImportNeed>>>({});
  protected readonly finding = signal(false);
  protected readonly findProblem = signal<string | null>(null);

  protected readonly key = itemKey;
  /** The server could not read the licence: its terms have only the id as their name (or none at all). */
  protected unreadable(licence: ImportInstallLicence): boolean {
    return !licence.terms?.name || licence.terms.name === licence.id;
  }
  protected readonly outside = computed<ImportInstallItem[]>(() => this.current().install.filter(needsConfirm));
  /** The plan as the list shows it: the files outside the catalog are not there, each has its card. */
  protected readonly listed = computed<ImportInstallPlan>(() => ({ ...this.current(), install: this.current().install.filter((i) => !needsConfirm(i)) }));
  /** The licences of what the list shows; the licence of a file outside the catalog is read and accepted in its card. */
  protected readonly listedLicences = computed(() =>
    (this.current().licences ?? []).filter((l) => !this.outside().some((i) => i.licence === l.id) || this.listed().install.some((i) => i.licence === l.id)),
  );
  /** The files in the order their cards were first shown, so a card stays in its place when its file gets an address or loses it. */
  protected readonly order = computed(() => [...(this.plan().unresolved ?? []).map((u) => u.file), ...this.plan().install.filter(needsConfirm).map((i) => i.name)]);
  protected readonly bytes = formatBytes;
  protected licenceOf(item: ImportInstallItem): ImportInstallLicence | undefined {
    return (this.current().licences ?? []).find((l) => l.id === item.licence);
  }
  /** The download of the item has not ended: its address cannot be taken back meanwhile. */
  protected downloading(item: ImportInstallItem): boolean {
    const state = this.rows()[itemKey(item)]?.state;
    return state === 'queued' || state === 'running';
  }
  protected readonly urls = urlsOf;

  /** The download of an item: the one started from here, or one that is running for it already (started from the Models page, or before the file was read again). */
  private recordOf(item: ImportInstallItem) {
    const all = this.store.downloads();
    const id = this.mine()[itemKey(item)];
    return (
      all.find((r) => r.id === id) ??
      all.find((r) => ACTIVE.includes(r.state) && (item.outside ? urlsOf(item).includes(r.source) : r.source === `catalog:${item.id}`))
    );
  }

  /** What each model of the plan shows beside it: why it cannot be downloaded yet, or how its download goes. A program has no row. */
  protected readonly rows = computed<Record<string, ItemRow>>(() => {
    const plan = this.current();
    const missing = new Set(plan.tokens ?? []);
    const out: Record<string, ItemRow> = {};
    for (const item of plan.install) {
      if (item.kind === 'component') continue;
      const key = itemKey(item);
      const record = this.recordOf(item);
      let blocked: string | null = null;
      if (plan.fits === false) blocked = $localize`:@@recipe.install.goWhy:There is not enough room on the disk.`;
      else if (item.licence && !this.accepted().has(item.licence)) blocked = $localize`:@@recipe.item.needsLicence:Read and accept its licence first.`;
      else if (item.token && missing.has(item.token)) blocked = $localize`:@@recipe.item.needsKey:It needs a download key that is not set.`;
      out[key] = {
        blocked,
        busy: this.starting().has(key) || this.planning(),
        state: record?.state,
        percent: record?.state === 'running' && record.total ? Math.min(100, Math.round((record.bytes / record.total) * 100)) : null,
        error: record?.state === 'failed' ? record.error || $localize`:@@recipe.item.failed:The download failed.` : this.itemErrors()[key],
      };
    }
    return out;
  });

  constructor() {
    // the edition and the keys decide what the search offers (Civitai is not offered by the public edition); the report is read once if nobody has
    if (!this.env.report()) void this.env.refresh().catch(() => undefined);
    // another plan (the file was read again): what was decided and started belongs to the old one, except a licence the person ticked that the new plan still asks for: the same
    // terms, the same tick (each finished download reads the file again, and the next item would otherwise ask for it once more)
    effect(() => {
      this.installId();
      const asked = new Set((untracked(() => this.plan().licences) ?? []).map((l) => l.id));
      this.accepted.update((s) => new Set([...s].filter((id) => asked.has(id))));
      this.remade.set(null);
      this.given.set({});
      this.found.set({});
      this.findProblem.set(null);
      this.problems.set({});
      this.itemErrors.set({});
      this.someFailed.set(false);
      this.expired.set(false);
    });
    // every download started from here ended: all well, the file is read again (the plan loses what is now here); otherwise it stays as it is and says so
    effect(() => {
      const ids = Object.values(this.mine());
      if (!ids.length) return;
      const all = this.store.downloads();
      const records = ids.map((id) => all.find((r) => r.id === id));
      if (records.some((r) => !r || ACTIVE.includes(r.state))) return;
      const told = ids.join('|');
      if (told === this.said) return;
      this.said = told;
      // a download the person cancelled did not fail: its Download is offered again and nothing else is said
      if (records.every((r) => r?.state === 'succeeded')) {
        this.mine.set({});
        this.reread.emit();
      } else if (records.some((r) => r?.state === 'failed')) this.someFailed.set(true);
    });
  }

  /**
   * The person pressed Download on one model, and only that one is asked for. A model of the catalog is downloaded the way the Models page does it, with its licence
   * when it has one (the button is off until the person accepted it). A file outside the catalog goes through the plan, which knows its address and its hash: pressing
   * Download in its card, where the address is shown, is the person's confirmation of it, so only its address is confirmed and only its licence sent, so the plan skips the other files outside the catalog. The store follows the download; its line shows it.
   */
  protected async download(item: ImportInstallItem): Promise<void> {
    const key = itemKey(item);
    if (this.rows()[key]?.blocked || this.starting().has(key)) return;
    this.starting.update((s) => new Set(s).add(key));
    this.itemErrors.update((m) => Object.fromEntries(Object.entries(m).filter(([k]) => k !== key)));
    this.someFailed.set(false);
    try {
      if (item.outside) {
        const plan = this.current();
        const licences = new Set(item.licence && this.accepted().has(item.licence) ? [item.licence] : []);
        const answer = await firstValueFrom(this.api.installImport(installRequest(this.installId(), plan, licences, new Set([key]))));
        await this.store.refresh().catch(() => undefined);
        const keys = new Map(plan.install.map((i) => [i.name, itemKey(i)]));
        this.mine.update((m) => ({ ...m, ...Object.fromEntries(answer.downloads.flatMap((d) => (keys.has(d.item) ? [[keys.get(d.item) as string, d.id]] : []))) }));
        const why = answer.skipped.find((s) => s.item === item.name)?.reason;
        if (why) this.itemErrors.update((m) => ({ ...m, [key]: why }));
      } else {
        const download = await this.store.start({ id: item.id, ...(item.licence ? { accept_licence: item.licence } : {}) });
        this.mine.update((m) => ({ ...m, [key]: download.id }));
      }
    } catch (e) {
      const error = e as HttpErrorResponse;
      if (item.outside && error.status === 404) this.expired.set(true);
      else this.itemErrors.update((m) => ({ ...m, [key]: error.error?.error?.message ?? $localize`:@@recipe.install.failed:The install could not be started.` }));
    } finally {
      this.starting.update((s) => new Set([...s].filter((k) => k !== key)));
    }
  }

  /** The person stops the download of an item: the server cancels it and drops what it had; its Download is offered again. */
  protected async cancel(item: ImportInstallItem): Promise<void> {
    const record = this.recordOf(item);
    if (!record || !ACTIVE.includes(record.state)) return;
    const key = itemKey(item);
    try {
      await this.store.cancel(record.id);
    } catch (e) {
      const why = (e as HttpErrorResponse).error?.error?.message ?? $localize`:@@recipe.item.cancelFailed:The download could not be cancelled.`;
      this.itemErrors.update((m) => ({ ...m, [key]: why }));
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
      if (!(file in skipped)) {
        this.given.update((g) => ({ ...g, [file]: url }));
        this.found.update((f) => Object.fromEntries(Object.entries(f).filter(([name]) => name !== file)));
      }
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
   * The person pressed Search: the server asks Hugging Face, or the site they chose (only now, and only the file names leave the machine) for the files the plan waits for. An empty list is an answer with its
   * `note`, never an error; what is left to explain is an expired plan (404) or a call that did not get through.
   */
  protected async search(site: FindSite = 'auto'): Promise<void> {
    this.finding.set(true);
    this.findProblem.set(null);
    try {
      const answer = await firstValueFrom(this.api.findImport(this.installId(), sourcesOf(site)));
      this.found.set(Object.fromEntries(answer.needs.map((n) => [n.file, n])));
    } catch (e) {
      const error = e as HttpErrorResponse;
      if (error.status === 404) this.expired.set(true);
      else this.findProblem.set(error.error?.error?.message ?? $localize`:@@recipe.find.failed:The search could not be made.`);
    } finally {
      this.finding.set(false);
    }
  }

  /**
   * The person asked for the installed equivalent of a file: `use` of the plan. The file leaves the plan; its scenes.yaml, when the server sends one, replaces the one the dialog would send.
   * Nothing downloads and the other files are as they were.
   */
  protected async useInstalled(file: string, catalogId: string): Promise<void> {
    this.planning.set(true);
    this.problems.update((p) => Object.fromEntries(Object.entries(p).filter(([name]) => name !== file)));
    try {
      const answer = await firstValueFrom(this.api.planImport(this.installId(), {}, { [file]: catalogId }));
      this.remade.set(answer.install);
      this.found.update((f) => Object.fromEntries(Object.entries(f).filter(([name]) => name !== file)));
      if (answer.again) this.again.emit(answer.again);
    } catch (e) {
      const error = e as HttpErrorResponse;
      if (error.status === 404) this.expired.set(true);
      else this.problems.update((p) => ({ ...p, [file]: error.error?.error?.message ?? $localize`:@@recipe.alt.failed:The installed one could not be used.` }));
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
      this.problems.update((p) => ({ ...p, ...Object.fromEntries(answer.skipped.map((s) => [s.item, s.reason])) }));
    } catch (e) {
      const error = e as HttpErrorResponse;
      if (error.status === 404) this.expired.set(true);
      else this.problems.update((p) => ({ ...p, [file]: error.error?.error?.message ?? $localize`:@@recipe.address.takeBackFailed:The address could not be taken back.` }));
    } finally {
      this.planning.set(false);
    }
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

  /** The acceptance is taken back: what is downloading under that licence is cancelled too. */
  protected takeBackLicence(licenceId: string): void {
    for (const item of this.current().install) if (item.licence === licenceId) void this.cancel(item);
    this.accepted.update((s) => {
      const next = new Set(s);
      next.delete(licenceId);
      return next;
    });
  }
}
