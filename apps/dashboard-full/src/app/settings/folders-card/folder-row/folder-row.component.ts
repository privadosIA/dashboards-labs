import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

import { Folder } from '../../../core/api.models';
import { BytesPipe } from '../../../shared/pipes/bytes.pipe';
import { ChangeDialogComponent, ChangeDialogData } from '../change-dialog/change-dialog.component';
import { busyLink, busyText, reasonText, roleIcon, roleLabel, sourceText, unavailableText } from '../folder-texts';
import { FoldersStore } from '../folders.store';
import { JobProgressComponent } from '../job-progress/job-progress.component';

/** Under this share of free space a folder says it is running out (a note; the server decides nothing here). */
const LOW_SHARE = 0.1;

/**
 * One folder: its path and where it comes from, its space, whether it is on a network disk, why it is not available when it is not, who fixes it when it is fixed, what the server refused last, the
 * change in progress and **Change**.
 */
@Component({
  selector: 'app-folder-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BytesPipe, JobProgressComponent, MatButtonModule, MatIconModule, RouterLink],
  templateUrl: './folder-row.component.html',
  styleUrl: './folder-row.component.scss',
})
export class FolderRowComponent {
  private readonly dialog = inject(MatDialog);
  protected readonly store = inject(FoldersStore);

  readonly folder = input.required<Folder>();

  protected readonly label = computed(() => roleLabel(this.folder().role));
  protected readonly icon = computed(() => roleIcon(this.folder().role));
  protected readonly source = computed(() => sourceText(this.folder().source, this.folder().locked));
  protected readonly why = computed(() => unavailableText(this.folder().problem_code, this.folder().role));
  /** The job of this folder, shown until it is applied (the restart block takes over when it waits for the restart). */
  protected readonly job = computed(() => {
    const job = this.store.jobOf(this.folder().role);
    return job && job.state !== 'done' && job.state !== 'restart-pending' ? job : null;
  });
  protected readonly low = computed(() => {
    const f = this.folder();
    return f.available && f.free_bytes !== undefined && !!f.total_bytes && f.free_bytes / f.total_bytes < LOW_SHARE;
  });
  /** What the server refused last, when it is about this folder (or about both). */
  protected readonly refusal = computed(() => {
    const refused = this.store.refused();
    return refused && (refused.role === null || refused.role === this.folder().role) ? refused.refusal : null;
  });
  protected readonly refusalText = computed(() => reasonText(this.refusal()));
  /** Change is off while the folder is fixed, a change goes on or waits for the restart, or the server says something is running. */
  protected readonly canChange = computed(() => !this.folder().locked && !this.store.working() && !this.store.waitingForRestart() && !this.refusal()?.busy?.length);

  protected readonly busyText = busyText;
  protected readonly busyLink = busyLink;

  protected change(): void {
    const data: ChangeDialogData = { folder: this.folder(), store: this.store };
    this.dialog.open<ChangeDialogComponent, ChangeDialogData>(ChangeDialogComponent, { data, width: '640px', maxWidth: '96vw', autoFocus: 'first-tabbable' });
  }
}
