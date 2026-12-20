import { HttpErrorResponse } from '@angular/common/http';
import { LabWindowService } from '@lab/window-ui';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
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
import { GivenPictures, StoredPicture, placePictures, roleName, sourceNameOf } from '../recipe-inputs/place-inputs';
import { outputModeOf, suggestProject } from './project-suggestion';

/**
 * What can be done with an opened file: make it again (a new project from `again`) or use it as a dataset entry (`dataset` through the preview of an
 * import, then the import wizard that shows its report). Neither writes anything until the person confirms the step that creates the project.
 * Making it again gives the project the pictures the person gave for the ones the file does not carry: the project is created, each picture is uploaded to its
 * sources and the scene is saved with each one in the field of its role. What could not be placed is told before the project is opened.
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
  private readonly windows = inject(LabWindowService);
  private readonly router = inject(Router);
  private readonly projects = inject(ProjectsStore);

  readonly recipe = input.required<FileRecipe>();
  readonly fileName = input.required<string>();
  /** The pictures given for `recipe().inputs`, by position. */
  readonly pictures = input<GivenPictures>({});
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
  /** How many of the pictures the file asks for were not given: the result will differ, said before creating. */
  protected readonly missing = computed(() => (this.recipe().inputs ?? []).filter((_, i) => !this.pictures()[i]).length);
  /** The project was created but some picture is not in its scene: what, in words. The person opens the project from here. */
  protected readonly unplaced = signal<string[] | null>(null);
  private created: string | null = null;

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
      const left = await this.givePictures(made.id, yaml);
      await this.projects.load();
      if (left.length) {
        // the project exists: what is not in its scene is told here, and the person opens it when they have read it
        this.created = made.id;
        this.unplaced.set(left);
        return;
      }
      await this.open(made.id);
    } catch (e) {
      const err = e as HttpErrorResponse;
      if (err.status === 409) this.taken.set(true);
      else this.failed.set((err.error as { error?: { message?: string } } | undefined)?.error?.message ?? $localize`:@@recipe.again.failed:The project could not be created.`);
    } finally {
      this.busy.set(false);
    }
  }

  /** Goes to the project that was made; the dialog goes away. */
  protected async open(id = this.created): Promise<void> {
    if (!id) return;
    this.leave.emit();
    await this.router.navigate(importedRoute({ id, mode: 'video' } satisfies ImportResult));
  }

  /**
   * Gives the new project the pictures: each one is uploaded to its sources, and the definition is saved with each one in the scene field of its role. It never throws:
   * the project exists already, so what failed is returned in words (the role, and the server's reason when it gave one) for the person to place by hand.
   */
  private async givePictures(id: string, yaml: string): Promise<string[]> {
    const inputs = this.recipe().inputs ?? [];
    const left: string[] = [];
    const stored: StoredPicture[] = [];
    for (const [key, file] of Object.entries(this.pictures())) {
      const index = Number(key);
      const input = inputs[index];
      if (!input) continue;
      try {
        const answer = await firstValueFrom(this.api.uploadPicture(id, sourceNameOf(input, file, index), file));
        stored.push({ role: input.role, name: answer.name });
      } catch (e) {
        left.push(`${roleName(input.role)}: ${reasonOf(e) ?? $localize`:@@recipe.inputs.uploadFailed:the picture could not be uploaded.`}`);
      }
    }
    if (!stored.length) return left;
    const placed = placePictures(yaml, stored);
    let unplaced = placed.unplaced;
    if (placed.changed) {
      try {
        await firstValueFrom(this.api.saveConfig(id, placed.yaml));
      } catch (e) {
        unplaced = stored;
        left.push(reasonOf(e) ?? $localize`:@@recipe.inputs.saveFailed:The scene could not be saved with its pictures.`);
      }
    }
    for (const picture of unplaced) {
      left.push($localize`:@@recipe.inputs.inSources:${roleName(picture.role)}:role:: it is in the sources of the project as ${picture.name}:name:, not in the scene.`);
    }
    return left;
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
        this.windows.open<ImportResult, ImportWizardStart>(ImportWizardComponent, { data, size: 'large' }).afterClosed(),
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

/** The reason the server gave for a refusal, when it gave one. */
function reasonOf(e: unknown): string | undefined {
  return ((e as HttpErrorResponse).error as { error?: { message?: string } } | undefined)?.error?.message;
}
