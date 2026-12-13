import { HttpErrorResponse } from '@angular/common/http';
import { ConfirmDelete, type ConfirmRequest } from '@lab/confirm-ui';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { firstValueFrom } from 'rxjs';

import { ApiService } from '../../core/api.service';
import { PanelComponent } from '../../shared/panel/panel.component';
import { FIXED_HOSTS, isHostName, withHost, withoutHost } from './import-hosts';

/**
 * Where a file may be downloaded from. A file records the address of the models it was made with; the server follows an address only on these hosts and only after the
 * person confirms it. The three it always allows are listed, and the ones added here are saved at once as the whole list.
 */
@Component({
  selector: 'app-import-hosts-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConfirmDelete, PanelComponent, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule],
  templateUrl: './import-hosts-card.component.html',
  styleUrl: './import-hosts-card.component.scss',
})
export class ImportHostsCardComponent {
  private readonly api = inject(ApiService);

  /** The hosts the person added, as the settings report them; an older server sends none. */
  readonly hosts = input<string[] | null>(null);
  /** The list after a save, as the server kept it. */
  readonly changed = output<string[]>();

  protected readonly fixed = FIXED_HOSTS;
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
