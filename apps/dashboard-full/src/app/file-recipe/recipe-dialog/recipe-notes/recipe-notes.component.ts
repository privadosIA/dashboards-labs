import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

import { FileRecipe } from '../../../core/api.models';

/**
 * What will differ from what made the file (what a ComfyUI graph has that Veritmo does not translate) and what the server says of this machine. The pictures the
 * file was made from are given in their own cards (`recipe-inputs/`).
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
  /** What the server wrote into the plan or says of this machine (the paths it gave to the models, the engine that is not installed): shown as it wrote it. */
  protected readonly notes = computed(() => this.recipe().notes ?? []);
  protected readonly comfy = computed(() => this.recipe().source === 'comfyui');
  protected readonly differs = computed(() => this.recipe().differs || this.comfy());
}
