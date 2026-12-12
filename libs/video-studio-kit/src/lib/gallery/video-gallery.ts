import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { filter, switchMap } from 'rxjs';

import { EditViewerDialog, type EditViewerAction } from '../edit-viewer-dialog/edit-viewer.dialog';
import { History } from '../history/history';
import { ConfirmDialog } from '../shared/confirm-dialog/confirm.dialog';
import type { VideoEdit } from '../video-edit/model';
import { VIDEO_EDIT } from '../video-edit/tokens';
import type { Generation } from '../video/model';
import { VIDEO_GENERATION } from '../video/tokens';
import { ViewerDialog, type ViewerAction } from '../viewer-dialog/viewer.dialog';

/**
 * The videos the server has made through the generation API (and the edits of videos), to look at, download and delete, as a
 * section of a host's own page. The host provides the studio with `allClients`, so it lists what every dashboard made. It makes
 * nothing: there is no form here.
 */
@Component({
  selector: 'lab-video-gallery',
  imports: [History],
  templateUrl: './video-gallery.html',
  styleUrl: './video-gallery.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VideoGallery {
  private readonly port = inject(VIDEO_GENERATION);
  private readonly editPort = inject(VIDEO_EDIT);
  private readonly dialog = inject(MatDialog);
  protected readonly generations = toSignal(this.port.list(), { initialValue: [] });
  protected readonly edits = toSignal(this.editPort.list(), { initialValue: [] });
  protected readonly models = toSignal(this.port.models(), { initialValue: [] });

  protected open(generation: Generation): void {
    this.dialog
      .open<ViewerDialog, Generation, ViewerAction>(ViewerDialog, { data: generation, width: '40rem', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((action) => {
        if (action === 'remove') this.remove(generation);
      });
  }

  protected remove(generation: Generation): void {
    this.confirm(() => this.port.remove(generation.id));
  }

  protected openEdit(edit: VideoEdit): void {
    this.dialog
      .open<EditViewerDialog, VideoEdit, EditViewerAction>(EditViewerDialog, { data: edit, width: '40rem', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((action) => {
        if (action === 'remove') this.removeEdit(edit);
      });
  }

  protected removeEdit(edit: VideoEdit): void {
    this.confirm(() => this.editPort.remove(edit.id));
  }

  private confirm(work: () => ReturnType<typeof this.port.remove>): void {
    this.dialog
      .open<ConfirmDialog, void, boolean>(ConfirmDialog)
      .afterClosed()
      .pipe(
        filter((confirmed) => confirmed === true),
        switchMap(work),
      )
      .subscribe();
  }
}
