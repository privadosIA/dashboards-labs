import { Injectable, inject } from '@angular/core';
import { LabWindowRef, LabWindowService } from '@lab/window-ui';

import { RecipeDialogComponent, RecipeDialogData } from './recipe-dialog/recipe-dialog.component';

/** Opens the recipe of a PNG or an MP4 in its dialog; a second file replaces the first. */
@Injectable({ providedIn: 'root' })
export class FileRecipeService {
  private readonly windows = inject(LabWindowService);
  private ref: LabWindowRef<undefined> | null = null;

  /** `ignored` is how many more files came with it that were not opened. */
  open(file: File, ignored = 0): void {
    this.ref?.close();
    const ref = this.windows.open<undefined, RecipeDialogData>(RecipeDialogComponent, {
      title: $localize`:@@recipe.title:How this file was made`,
      note: file.name,
      size: 'large',
      testid: 'recipe-window',
      parts: 'recipe',
      data: { file, ignored },
    });
    this.ref = ref;
    ref.afterClosed().subscribe(() => {
      if (this.ref === ref) this.ref = null;
    });
  }
}
