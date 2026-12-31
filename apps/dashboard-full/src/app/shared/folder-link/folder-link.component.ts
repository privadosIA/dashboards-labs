import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { FolderRole } from '../../core/api.models';
import { ApiService } from '../../core/api.service';
import { roleIcon, roleLabel } from '../../settings/folders-card/folder-texts';

/**
 * Where a folder is, and the way to change it: one line for a screen that lives in a folder (Projects). It reads the folders once and says nothing when the server has no such route or does not answer, so a
 * screen never shows a link to a card that is not there.
 */
@Component({
  selector: 'app-folder-link',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink],
  templateUrl: './folder-link.component.html',
  styleUrl: './folder-link.component.scss',
})
export class FolderLinkComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly folder = input.required<FolderRole>();
  protected readonly dir = signal<string | null>(null);
  protected readonly label = () => roleLabel(this.folder());
  protected readonly icon = () => roleIcon(this.folder());

  async ngOnInit(): Promise<void> {
    try {
      const answer = await firstValueFrom(this.api.getFolders());
      this.dir.set(answer.folders.find((f) => f.role === this.folder())?.dir ?? null);
    } catch {
      this.dir.set(null);
    }
  }
}
