import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { LAB_WINDOW_DATA, LabWindowRef } from '@lab/window-ui';
import { Subscription } from 'rxjs';

import { FileRecipe, MAX_RECIPE_FILE_BYTES } from '../../core/api.models';
import { ApiService } from '../../core/api.service';
import { OpenFileButtonComponent } from '../open-file-button/open-file-button.component';
import { iconOfFile, isJsonFile, isPictureFile, isSongFile } from '../openable';
import { RecipeField, recipeFields } from '../recipe-fields';
import { RecipeActionsComponent } from './recipe-actions/recipe-actions.component';
import { RecipeInstallComponent } from './recipe-install/recipe-install.component';
import { RecipeModelsComponent } from './recipe-models/recipe-models.component';
import { RecipeNotesComponent } from './recipe-notes/recipe-notes.component';
import { RecipeInputsComponent } from './recipe-inputs/recipe-inputs.component';
import { GivenPictures } from './recipe-inputs/place-inputs';
import { RecipeSourcesComponent } from './recipe-sources/recipe-sources.component';

export interface RecipeDialogData {
  file: File;
  /** More files that came with it and were not opened. */
  ignored: number;
}

/**
 * The recipe of a PNG or an MP4: what the server says of how it was made, in a dialog. The file stays in memory so it can be read again after the models
 * it names were installed. Opening a file creates nothing; every refusal is told here, in words, and is no toast.
 */
@Component({
  selector: 'app-recipe-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, MatProgressBarModule, OpenFileButtonComponent, RecipeInstallComponent, RecipeModelsComponent, RecipeNotesComponent, RecipeInputsComponent, RecipeSourcesComponent, RecipeActionsComponent],
  templateUrl: './recipe-dialog.component.html',
  styleUrl: './recipe-dialog.component.scss',
})
export class RecipeDialogComponent {
  private readonly api = inject(ApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly data = inject<RecipeDialogData>(LAB_WINDOW_DATA);
  private readonly ref = inject(LabWindowRef);
  private upload: Subscription | null = null;

  protected readonly file = signal<File>(this.data.file);
  protected readonly ignored = signal(this.data.ignored);
  protected readonly sending = signal(false);
  /** How much of the file has gone up, 0 to 100. */
  protected readonly progress = signal(0);
  protected readonly recipe = signal<FileRecipe | null>(null);
  /** The scenes.yaml the server made when the person chose an installed equivalent (`use`): the one to create the project from. Null until then and when the file is read again. */
  private readonly againOverride = signal<string | null>(null);
  /** The recipe the actions work on: the file's, with the `again` of the installed equivalents chosen. */
  protected readonly effective = computed<FileRecipe | null>(() => {
    const r = this.recipe();
    const again = this.againOverride();
    return r && again ? { ...r, again } : r;
  });
  /** The pictures the person gave for the ones the file does not carry, by their position in `inputs`. Kept while the same file is read again; another file starts with none. */
  protected readonly pictures = signal<GivenPictures>({});
  protected chosenAgain(again: string): void {
    this.againOverride.set(again);
  }
  protected readonly error = signal<string | null>(null);
  protected readonly copied = signal(false);
  /** Some model the file names is not installed or waits for its licence: after installing it, the file can be read again. */
  /** The files of the plan that come from outside the catalog: their licence and address are decided in the plan, not on the models card. */
  protected readonly listed = computed(() => (this.recipe()?.install?.install ?? []).filter((i) => i.outside).map((i) => i.name));
  /** The files that wait under «What cannot be downloaded», where each has its card (the file, its role, why it cannot and where to drop it): they are not listed twice among the models. */
  private readonly unresolvedFiles = computed(() => (this.recipe()?.install_id ? (this.recipe()?.install?.unresolved ?? []).map((u) => u.file) : []));
  /** The models the file names that are not already a card of «What cannot be downloaded». */
  protected readonly modelsShown = computed(() => (this.recipe()?.models ?? []).filter((m) => !this.unresolvedFiles().includes(m.file)));
  protected readonly pending = computed(() => (this.recipe()?.models ?? []).some((m) => m.state !== 'present'));

  /** A picture is shown as itself and a song is played; the rest has an icon. Both keep an object URL for as long as the file is open. */
  protected readonly isPicture = computed(() => isPictureFile(this.file()));
  protected readonly isSong = computed(() => isSongFile(this.file()));
  protected readonly icon = computed(() => iconOfFile(this.file()));
  protected readonly thumbnail = signal<string | null>(null);
  protected readonly fields = computed<RecipeField[]>(() => recipeFields(this.recipe()?.recipe));
  protected readonly sourceName = computed(() => (this.recipe()?.source === 'comfyui' ? 'ComfyUI' : this.recipe()?.source === 'veritmo' ? 'Veritmo' : (this.recipe()?.source ?? '')));
  protected readonly kindName = computed(() => {
    switch (this.recipe()?.kind) {
      case 'picture':
        return $localize`:@@recipe.kind.picture:a picture`;
      case 'clip':
        return $localize`:@@recipe.kind.clip:a clip`;
      case 'video':
        return $localize`:@@recipe.kind.video:a video`;
      case 'song':
        return $localize`:@@recipe.kind.song:a song`;
      case 'model3d':
        return $localize`:@@recipe.kind.model3d:a 3D model`;
      case 'graphic':
        return $localize`:@@recipe.kind.graphic:a graphic`;
      case 'piece':
        return $localize`:@@recipe.kind.piece:a piece chopped from a song`;
      case 'workflow':
        return $localize`:@@recipe.kind.workflow:a workflow`;
      default:
        return this.recipe()?.kind ?? '';
    }
  });
  /** The file has its prompt text but no recipe (its owner chose a lower level of metadata). */
  protected readonly lessThanUsual = computed(() => {
    const r = this.recipe();
    return !!r && !r.recipe && r.source === 'veritmo';
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.upload?.unsubscribe();
      this.revokeThumbnail();
    });
    this.load(this.data.file, this.data.ignored);
  }

  /** Opens another file in the same dialog. */
  protected load(file: File, ignored = 0): void {
    this.upload?.unsubscribe();
    this.file.set(file);
    this.ignored.set(ignored);
    this.recipe.set(null);
    this.againOverride.set(null);
    this.pictures.set({});
    this.error.set(null);
    this.progress.set(0);
    this.copied.set(false);
    this.revokeThumbnail();
    if (this.isPicture() || this.isSong()) this.thumbnail.set(URL.createObjectURL(file));
    this.read();
  }

  /** Sends the file again: after models were installed or a licence accepted, the states and the actions follow the new answer. */
  protected read(): void {
    this.upload?.unsubscribe();
    const file = this.file();
    this.error.set(null);
    if (file.size > MAX_RECIPE_FILE_BYTES) {
      this.recipe.set(null);
      this.error.set($localize`:@@recipe.error.tooBig:This file is bigger than 512 MB, the most Veritmo opens.`);
      return;
    }
    this.sending.set(true);
    this.progress.set(0);
    this.upload = this.api
      .openFile(file)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (event) => {
          if (event.type === 'progress') this.progress.set(event.total ? Math.round((event.loaded / event.total) * 100) : 0);
          else {
            this.recipe.set(event.recipe);
            // another plan, another file read: what was chosen for the old one is not carried over
            this.againOverride.set(null);
            this.sending.set(false);
          }
        },
        error: (e: unknown) => {
          this.recipe.set(null);
          this.error.set(explain(e, file));
          this.sending.set(false);
        },
      });
  }

  protected close(): void {
    this.ref.close();
  }

  protected async copy(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.copied.set(true);
    } catch {
      this.copied.set(false);
    }
  }

  private revokeThumbnail(): void {
    const url = this.thumbnail();
    if (url) URL.revokeObjectURL(url);
    this.thumbnail.set(null);
  }
}

/** What the server's refusal says, in words: the status tells what went wrong, the server's message why. */
export function explain(e: unknown, file?: Pick<File, 'name' | 'type'>): string {
  const err = e as HttpErrorResponse;
  const why = (err?.error as { error?: { message?: string } } | undefined)?.error?.message;
  // a workflow .json that is refused (the editor format, any other JSON, a graph too big): the server's words say what to do, as they come
  if (why && file && isJsonFile(file) && (err?.status === 415 || err?.status === 422)) return why;
  switch (err?.status) {
    case 413:
      return $localize`:@@recipe.error.413:This file is bigger than 512 MB, the most Veritmo opens.`;
    case 415:
      return $localize`:@@recipe.error.415:Veritmo cannot read this kind of file: open a picture, a video, a song or a 3D model that Veritmo made.`;
    case 422:
      return why
        ? $localize`:@@recipe.error.422why:This file carries no recipe: ${why}:reason:`
        : $localize`:@@recipe.error.422:This file carries no recipe: it was not made by Veritmo or ComfyUI, or its owner chose not to write it.`;
    case 0:
      return $localize`:@@recipe.error.network:The server could not be reached, so the file was not read.`;
    default:
      return why ?? $localize`:@@recipe.error.other:The file could not be read.`;
  }
}
