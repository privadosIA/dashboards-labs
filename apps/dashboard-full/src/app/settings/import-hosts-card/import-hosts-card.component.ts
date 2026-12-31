import { HttpErrorResponse } from '@angular/common/http';
import { ConfirmDelete, type ConfirmRequest } from '@lab/confirm-ui';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { firstValueFrom } from 'rxjs';

import { ApiService } from '../../core/api.service';
import { EnvironmentStore } from '../../core/environment.store';
import { PanelComponent } from '../../shared/panel/panel.component';
import { FIXED_HOSTS, isHostName, withHost, withoutHost } from './import-hosts';

/**
 * Where a file may be downloaded from. A file records the address of the models it was made with; the server follows an address only on these hosts and only after the
 * person confirms it. The ones it always allows are listed, and the ones added here are saved at once as the whole list.
 */
@Component({
  selector: 'app-import-hosts-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConfirmDelete, PanelComponent, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSlideToggleModule],
  templateUrl: './import-hosts-card.component.html',
  styleUrl: './import-hosts-card.component.scss',
})
export class ImportHostsCardComponent {
  private readonly api = inject(ApiService);

  /** The hosts the person added, as the settings report them; an older server sends none. */
  readonly hosts = input<string[] | null>(null);
  /** The list after a save, as the server kept it. */
  readonly changed = output<string[]>();
  /** Whether Search may ask Hugging Face where a missing file is (`import_search`); an older server sends nothing and the search is on. */
  readonly search = input<boolean | null>(null);
  /** The switch after a save, as the server kept it. */
  readonly searchChanged = output<boolean>();
  protected readonly searchOn = computed(() => this.search() !== false);
  protected readonly searchSaving = signal(false);
  protected readonly searchError = signal<string | null>(null);

  /** Turns the search on or off: only `import_search` is sent, and the switch shows what the server kept. */
  protected async setSearch(on: boolean): Promise<void> {
    this.searchSaving.set(true);
    this.searchError.set(null);
    try {
      const res = await firstValueFrom(this.api.putImportSearch(on));
      this.searchChanged.emit(res.import_search ?? on);
    } catch (e) {
      this.searchError.set(((e as HttpErrorResponse).error as { error?: { message?: string } } | undefined)?.error?.message ?? $localize`:@@importSearch.failed:The setting could not be saved.`);
    } finally {
      this.searchSaving.set(false);
    }
  }

  private readonly env = inject(EnvironmentStore);
  /** When the server refuses to download from Civitai, although its list of hosts has it, the card says so. */
  protected readonly noCivitai = this.env.isPublic;
  protected readonly fixed = computed(() => (this.noCivitai() ? FIXED_HOSTS.filter((host) => host !== 'civitai.com') : FIXED_HOSTS));

  constructor() {
    void this.env.ensureLoaded().catch(() => undefined);
  }
  protected readonly added = computed(() => this.hosts() ?? []);
  protected readonly draft = signal('');
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly canAdd = computed(() => this.draft().trim() !== '' && !this.saving());

  protected typed(event: Event): void {
    this.draft.set((event.target as HTMLInputElement).value);
  }

  protected removeLabel(host: string): string {
    return $localize`:@@importHosts.remove:Remove ${host}:host:`;
  }

  protected async add(): Promise<void> {
    const text = this.draft();
    if (!isHostName(text)) {
      this.error.set($localize`:@@importHosts.notHost:Write a host name only, like models.example.org: no https://, no port and no path.`);
      return;
    }
    if (await this.save(withHost(this.added(), text))) this.draft.set('');
  }

  protected async remove(host: string): Promise<void> {
    await this.save(withoutHost(this.added(), host));
  }

  private async save(list: string[]): Promise<boolean> {
    this.saving.set(true);
    this.error.set(null);
    try {
      const res = await firstValueFrom(this.api.putImportHosts(list));
      this.changed.emit(res.import_hosts ?? list);
      return true;
    } catch (e) {
      this.error.set(((e as HttpErrorResponse).error as { error?: { message?: string } } | undefined)?.error?.message ?? $localize`:@@importHosts.failed:The hosts could not be saved.`);
      return false;
    } finally {
      this.saving.set(false);
    }
  }


  protected removeRequest(host: string): ConfirmRequest {
    return { thing: host, noun: $localize`:@@importHosts.noun:host` };
  }
}
