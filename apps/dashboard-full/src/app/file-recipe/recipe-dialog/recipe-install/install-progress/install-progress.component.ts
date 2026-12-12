import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';

import { DownloadRecord, ImportInstallResponse } from '../../../../core/api.models';
import { ModelsStore } from '../../../../core/models.store';

/** One line of what was started: the item, and its download as far as the store knows it. */
export interface ProgressLine {
  id: string;
  item: string;
  record: DownloadRecord | undefined;
  /** 0 to 100 while it runs and the size is known. */
  percent: number | null;
}

/** How a download is told: an icon and a word, never the colour alone. */
export function downloadView(state: string | undefined): { icon: string; text: string } {
  switch (state) {
    case 'succeeded':
      return { icon: 'check_circle', text: $localize`:@@recipe.progress.done:Installed` };
    case 'failed':
      return { icon: 'error', text: $localize`:@@recipe.progress.failed:Failed` };
    case 'cancelled':
      return { icon: 'cancel', text: $localize`:@@recipe.progress.cancelled:Cancelled` };
    case 'running':
      return { icon: 'downloading', text: $localize`:@@recipe.progress.running:Downloading` };
    case 'queued':
      return { icon: 'schedule', text: $localize`:@@recipe.progress.queued:Waiting` };
    default:
      return { icon: 'hourglass_empty', text: $localize`:@@recipe.progress.starting:Starting` };
  }
}

/**
 * What `POST /api/import/install` started, followed to its end through the downloads of the models store, and what it left out with the reason.
 * A program is never installed from here: its line links to the Environment page. It says when every download ended, and whether all of them well.
 */
@Component({
  selector: 'app-install-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, MatProgressBarModule, RouterLink],
  templateUrl: './install-progress.component.html',
  styleUrl: './install-progress.component.scss',
})
export class InstallProgressComponent {
  private readonly store = inject(ModelsStore);

  readonly started = input.required<ImportInstallResponse>();
  /** The names of the items of the plan that are programs. */
  readonly programs = input<string[]>([]);
  /** The person follows the link to the Environment page: the dialog closes. */
  readonly leave = output<void>();
  /** Every download ended; `true` when all of them well. Said once for each answer. */
  readonly ended = output<boolean>();

  protected readonly view = downloadView;
  protected readonly lines = computed<ProgressLine[]>(() =>
    this.started().downloads.map((d) => {
      const record = this.store.downloads().find((r) => r.id === d.id);
      const percent = record?.state === 'running' && record.total ? Math.min(100, Math.round((record.bytes / record.total) * 100)) : null;
      return { id: d.id, item: d.item, record, percent };
    }),
  );
  protected readonly isProgram = (item: string): boolean => this.programs().includes(item);

  private said: ImportInstallResponse | null = null;

  constructor() {
    effect(() => {
      const lines = this.lines();
      const started = this.started();
      if (this.said === started || !lines.length) return;
      if (lines.every((l) => l.record && !['queued', 'running'].includes(l.record.state))) {
        this.said = started;
        this.ended.emit(lines.every((l) => l.record?.state === 'succeeded'));
      }
    });
  }
}
