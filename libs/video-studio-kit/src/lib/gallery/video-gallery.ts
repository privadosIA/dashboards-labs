import { ChangeDetectionStrategy, Component, inject, viewChild } from '@angular/core';
import { ConfirmService } from '@lab/confirm-ui';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { BusyService } from '@lab/busy-ui';
import { filter, from, switchMap, type Observable } from 'rxjs';

import { LanguageService } from '../core/language';
import { textsFor } from '../core/texts';
import { EditViewerDialog, type EditViewerAction } from '../edit-viewer-dialog/edit-viewer.dialog';
import { History } from '../history/history';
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
  private readonly confirmation = inject(ConfirmService);
  private readonly blocking = inject(BusyService);
  private readonly t = textsFor(inject(LanguageService).lang);
  private readonly history = viewChild(History);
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
    this.confirm(() => this.blocking.run({ label: this.t.busy.removing, cancel: { kind: 'abort' } }, this.port.remove(generation.id)));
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
    this.confirm(() => this.blocking.run({ label: this.t.busy.removing, cancel: { kind: 'abort' } }, this.editPort.remove(edit.id)));
  }

  private confirm(work: () => Observable<unknown>): void {
    from(this.confirmation.ask({ question: this.t.confirm.question, noun: this.t.confirm.noun }))
      .pipe(
        filter((answer) => answer.confirmed),
        switchMap(work),
      )
      .subscribe(() => this.history()?.reload());
  }
}
