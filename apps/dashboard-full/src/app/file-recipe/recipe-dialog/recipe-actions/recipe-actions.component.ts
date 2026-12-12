import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { FileRecipe, ImportResult } from '../../../core/api.models';
import { ApiService } from '../../../core/api.service';
import { ProjectsStore } from '../../../core/projects.store';
import { ImportWizardComponent, ImportWizardStart } from '../../../projects/import-wizard/import-wizard.component';
import { importedRoute } from '../../../projects/import-wizard/imported-project';
import { PROJECT_ID_PATTERN } from '../../../projects/project-name-dialog/project-name-dialog.component';
import { outputModeOf, suggestProject } from './project-suggestion';

/**
 * What can be done with an opened file: make it again (a new project from `again`) or use it as a dataset entry (`dataset` through the preview of an
 * import, then the import wizard that shows its report). Neither writes anything until the person confirms the step that creates the project.
 */
@Component({
  selector: 'app-recipe-actions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, ReactiveFormsModule],
  templateUrl: './recipe-actions.component.html',
  styleUrl: './recipe-actions.component.scss',
})
export class RecipeActionsComponent {
  private readonly api = inject(ApiService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly projects = inject(ProjectsStore);

  readonly recipe = input.required<FileRecipe>();
  readonly fileName = input.required<string>();
  /** The dialog goes away: a project was created or the import wizard took over. */
  readonly leave = output<void>();

  protected readonly canAgain = computed(() => !!this.recipe().again);
  protected readonly canDataset = computed(() => !!this.recipe().dataset);
  /** Why it cannot be made again, as the server says it; a file with no reason gets the plain one. */
  protected readonly refusal = computed(() => this.recipe().refused || $localize`:@@recipe.again.cannot:This kind of file cannot be made again yet.`);

  protected readonly naming = signal(false);
  protected readonly busy = signal(false);
  protected readonly taken = signal(false);
  protected readonly failed = signal<string | null>(null);
  protected readonly name = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(PROJECT_ID_PATTERN)] });

  protected askName(): void {
    this.failed.set(null);
    this.taken.set(false);
    this.name.setValue(suggestProject(this.recipe(), this.fileName()));
    this.naming.set(true);
  }

  protected async again(): Promise<void> {
    const yaml = this.recipe().again;
    if (!yaml || this.name.invalid) {
      this.name.markAsTouched();
      return;
    }
    this.busy.set(true);
    this.taken.set(false);
    this.failed.set(null);
    try {
      const made = await firstValueFrom(this.api.confirmImport(this.name.value, yaml, true));
      await this.projects.load();
      this.leave.emit();
      await this.router.navigate(importedRoute({ id: made.id, mode: 'video' } satisfies ImportResult));
    } catch (e) {
      const err = e as HttpErrorResponse;
      if (err.status === 409) this.taken.set(true);
      else this.failed.set((err.error as { error?: { message?: string } } | undefined)?.error?.message ?? $localize`:@@recipe.again.failed:The project could not be created.`);
    } finally {
      this.busy.set(false);
    }
  }

  protected async asEntry(): Promise<void> {
    const content = this.recipe().dataset;
    if (!content) return;
    const projectId = suggestProject(this.recipe(), this.fileName());
    const outputMode = outputModeOf(this.recipe());
    this.busy.set(true);
    this.failed.set(null);
    try {
      const preview = await firstValueFrom(this.api.previewImport(content, projectId, undefined, 'video', outputMode));
      this.leave.emit();
      const data: ImportWizardStart = { content, name: this.fileName(), projectId, preview, outputMode };
      const created = await firstValueFrom(
        this.dialog.open<ImportWizardComponent, ImportWizardStart, ImportResult>(ImportWizardComponent, { data, width: '720px', maxWidth: '95vw' }).afterClosed(),
      );
      if (created) {
        await this.projects.load();
        await this.router.navigate(importedRoute(created));
      }
    } catch {
      // the error interceptor already told the person what the preview refused
    } finally {
      this.busy.set(false);
    }
  }
}
