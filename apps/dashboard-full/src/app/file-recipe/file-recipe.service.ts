import { Injectable, inject } from '@angular/core';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';

import { RecipeDialogComponent, RecipeDialogData } from './recipe-dialog/recipe-dialog.component';

/** Opens the recipe of a PNG or an MP4 in its dialog; a second file replaces the first. */
@Injectable({ providedIn: 'root' })
export class FileRecipeService {
  private readonly dialog = inject(MatDialog);
  private ref: MatDialogRef<RecipeDialogComponent> | null = null;

  /** `ignored` is how many more files came with it that were not opened. */
  open(file: File, ignored = 0): void {
    this.ref?.close();
    const ref = this.dialog.open<RecipeDialogComponent, RecipeDialogData>(RecipeDialogComponent, {
      data: { file, ignored },
      width: '720px',
      maxWidth: '95vw',
      autoFocus: 'first-tabbable',
    });
    this.ref = ref;
    ref.afterClosed().subscribe(() => {
      if (this.ref === ref) this.ref = null;
    });
  }
}
