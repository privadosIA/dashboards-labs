import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { FolderJob } from '../../../core/api.models';
import { BytesPipe } from '../../../shared/pipes/bytes.pipe';
import { DurationPipe } from '../../../shared/pipes/duration.pipe';
import { stateText } from '../folder-texts';
import { FoldersStore } from '../folders.store';

/** The states in which the server is still working: they can be cancelled and show a bar. */
const WORKING = new Set(['checking', 'waiting', 'copying', 'verifying', 'switching']);

/**
 * The change of a folder as the server reports it: the stage, the files and bytes done out of the total, the rate and the time left, the file in hand, and, when it did not end well, what happened and what
 * stays in the old folder. Cancel while it works; resume what was cut, failed (when the server says it can) or interrupted.
 */
@Component({
  selector: 'app-job-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BytesPipe, DurationPipe, MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './job-progress.component.html',
  styleUrl: './job-progress.component.scss',
})
export class JobProgressComponent {
  protected readonly store = inject(FoldersStore);

  readonly job = input.required<FolderJob>();

  protected readonly working = computed(() => WORKING.has(this.job().state));
  protected readonly state = computed(() => stateText(this.job().state));
  /** A bar with a value only when there is something to count: the copy and its check. */
  protected readonly percent = computed(() => {
    const j = this.job();
    return j.bytes_total && j.bytes_total > 0 ? Math.min(100, Math.round(((j.bytes_done ?? 0) / j.bytes_total) * 100)) : null;
  });
  /** The counts are drawn while it works, or when the server brings them: a stopped job that comes without them would read "0 of N" with the copied files still in the new folder. */
  protected readonly counted = computed(() => {
    const j = this.job();
    return !!j.bytes_total && (this.working() || j.bytes_done !== undefined || j.files_done !== undefined);
  });
  protected readonly icon = computed(() => {
    switch (this.job().state) {
      case 'failed':
        return 'error';
      case 'cancelled':
        return 'cancel';
      case 'interrupted':
        return 'pause_circle';
      default:
        return 'sync';
    }
  });
  protected readonly canResume = computed(() => !!this.job().can_resume && !this.working());
  protected readonly ended = computed(() => !this.working());
}
