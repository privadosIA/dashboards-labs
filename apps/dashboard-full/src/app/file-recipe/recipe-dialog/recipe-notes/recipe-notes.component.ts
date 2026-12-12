import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

import { FileRecipe } from '../../../core/api.models';

/**
 * What will differ from what made the file (what a ComfyUI graph has that Veritmo does not translate) and the pictures the file was made from that it does
 * not carry. Nothing is uploaded for them: the person adds them in the project that is made.
 */
@Component({
  selector: 'app-recipe-notes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  templateUrl: './recipe-notes.component.html',
  styleUrl: './recipe-notes.component.scss',
})
export class RecipeNotesComponent {
  readonly recipe = input.required<FileRecipe>();
  protected readonly report = computed(() => this.recipe().report ?? []);
  protected readonly inputs = computed(() => this.recipe().inputs ?? []);
  protected readonly comfy = computed(() => this.recipe().source === 'comfyui');
  protected readonly differs = computed(() => this.recipe().differs || this.comfy());
}
