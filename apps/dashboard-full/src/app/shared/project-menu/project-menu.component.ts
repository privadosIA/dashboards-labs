import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router } from '@angular/router';

import { ProjectsStore } from '../../core/projects.store';
import { ProjectDeleteService } from '../project-delete/project-delete.service';

/**
 * The **Delete** button of a page inside a project, at the end of the row of the header's actions: it is the very operation of the Projects list (same question, same call, same refusals). When the project was deleted the page it was on is gone, so it goes to the list and says so; a cancel or a refusal leaves the page as it is.
 */
@Component({
  selector: 'app-project-menu',
  imports: [MatButtonModule, MatIconModule, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './project-menu.component.html',
  styleUrl: './project-menu.component.scss',
})
export class ProjectMenuComponent {
  readonly projectId = input.required<string>();

  private readonly deleter = inject(ProjectDeleteService);
  private readonly projects = inject(ProjectsStore);
  private readonly router = inject(Router);
  private readonly snack = inject(MatSnackBar);

  protected async deleteProject(): Promise<void> {
    const id = this.projectId();
    // The pages inside a project are plain projects; the kind is known only when the list was read, and it is only needed for the items that have their own route.
    const kind = this.projects.projects().find((p) => p.id === id)?.kind;
    let deleted = false;
    try {
      deleted = await this.deleter.confirmAndDelete({ id, kind });
    } catch {
      return; // the server refused (a run is active, for one) and the notice of the interceptor has said why: the page stays
    }
    if (!deleted) return;
    await this.router.navigate(['/projects']);
    this.snack.open($localize`:@@projectMenu.deleted:The project “${id}:project:” was deleted.`, $localize`:@@projects.exportClose:Close`, { duration: 6000 });
  }
}
