import { FileRecipe } from '../../../core/api.models';
import { PROJECT_ID_PATTERN } from '../../../projects/project-name-dialog/project-name-dialog.component';

/** A project name for what a file makes: the project the recipe came from, else the name of the file, made plain; always one the server's pattern takes. */
export function suggestProject(recipe: FileRecipe, fileName: string): string {
  const fromRecipe = recipe.recipe?.['project'];
  if (typeof fromRecipe === 'string' && PROJECT_ID_PATTERN.test(fromRecipe)) return fromRecipe;
  const plain = fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[^A-Za-z0-9._-]/g, '-')
    .replace(/^[^A-Za-z0-9]+/, '')
    .slice(0, 64);
  return plain || 'file';
}

/** A picture is an images project, a clip or a video a video one. */
export const outputModeOf = (recipe: FileRecipe): 'images' | 'video' => (recipe.kind === 'picture' ? 'images' : 'video');
