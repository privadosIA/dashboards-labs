import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { firstValueFrom } from 'rxjs';

import { ApiErrorBody } from '../../core/api.models';
import { ApiService } from '../../core/api.service';
import { EnvironmentStore } from '../../core/environment.store';
import { PanelComponent } from '../../shared/panel/panel.component';

/**
 * The install this server runs in, when `veritmo setup` made it: a button that takes this tab to the page that manages it (add features, remove
 * what was installed, uninstall) when this panel is used from the machine of the server, and always the command that opens it from a
 * terminal or from another machine. The address the server answers carries a secret token: it is opened, never shown or logged.
 */
@Component({
  selector: 'app-install-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PanelComponent, MatButtonModule, MatIconModule],
  templateUrl: './install-card.component.html',
  styleUrl: './install-card.component.scss',
})
export class InstallCardComponent {
  protected readonly env = inject(EnvironmentStore);
  private readonly api = inject(ApiService);

  protected readonly opening = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly copied = signal(false);

  protected async manage(): Promise<void> {
    this.opening.set(true);
    this.error.set(null);
    try {
      const { url } = await firstValueFrom(this.api.manageInstall());
      this.goTo(url); // this very tab: a tab of the dashboard left behind would be talking to a server that an uninstall can stop
    } catch (err) {
      const body = err instanceof HttpErrorResponse ? (err.error as ApiErrorBody | undefined) : undefined;
      this.error.set(body?.error?.message ?? $localize`:@@install.openFailed:The page could not be opened.`);
    } finally {
      this.opening.set(false);
    }
  }

  /** Takes this tab to the page (a method of its own so that a test can stand in for the navigation). */
  protected goTo(url: string): void {
    window.location.assign(url);
  }

  protected async copy(command: string): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(command);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    } catch {
      this.copied.set(false); // the command is on screen: it can be selected by hand
    }
  }
}
