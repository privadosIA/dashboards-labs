import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmService } from '@lab/confirm-ui';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';

import type { ProjectKind } from '../../core/api.models';
import { ProjectsStore } from '../../core/projects.store';
import { openConfirm } from '../confirm/open-confirm';
import { isAnimation } from '../project-kind';

/**
 * The one way a project is deleted: the list of projects and the pages inside a project both ask it. It asks for the confirmation, which names what is removed, and only
 * after an explicit yes calls the server (the project's own route, or the item's for a generation item or an animation). It answers `true` when the project was deleted and `false`
 * when the person cancelled. A refusal of the server for a project reaches the person through the error interceptor's notice and is thrown again, as the list always did; an animation
 * says its reason itself (the interceptor skips the music motion routes) and answers `false`.
 */
@Injectable({ providedIn: 'root' })
export class ProjectDeleteService {
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmService);
  private readonly store = inject(ProjectsStore);
  private readonly snack = inject(MatSnackBar);

  async confirmAndDelete(p: { id: string; kind?: ProjectKind }): Promise<boolean> {
    const animation = isAnimation(p.kind);
    const ok = await firstValueFrom(
      openConfirm(this.confirm, {
        title: $localize`:@@projects.deleteTitle:Are you sure you want to delete “${p.id}:project:”?`,
        // The library says whether it can be undone; the lists say everything that goes with the thing.
        lost: animation
          ? [$localize`:@@projects.deleteAnimationLost.script:its script and its design`, $localize`:@@projects.deleteAnimationLost.renders:every render it made`]
          : [
              $localize`:@@projects.deleteLost.scenes:its scenes (scenes.yaml)`,
              $localize`:@@projects.deleteLost.results:every video, picture, song, 3D model and any other result it made (folder out/)`,
              $localize`:@@projects.deleteLost.clips:the clips kept for each scene`,
              $localize`:@@projects.deleteLost.cache:its cache (folders cache/ and tmp/)`,
            ],
        confirmLabel: animation ? $localize`:@@projects.deleteAnimationAction:Delete animation` : $localize`:@@projects.deleteAction:Delete project`,
        destructive: true,
      }),
    );
    if (!ok) return false;
    try {
      await this.store.remove(p.id, p.kind);
      return true;
    } catch (err) {
      // The notice of the error interceptor skips the music motion routes (their screens say the reason), so an animation says it here.
      if (!animation) throw err;
      this.snack.open((err as HttpErrorResponse)?.error?.error?.message ?? $localize`:@@projects.deleteAnimationFailed:The animation could not be deleted.`, $localize`:@@projects.exportClose:Close`, { duration: 8000 });
      return false;
    }
  }
}
