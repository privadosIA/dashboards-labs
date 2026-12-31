import type { ProjectKind } from '../core/api.models';
import type { KindChoice } from '../core/kind-filter.store';

/**
 * What a project row or a kept clip is when it is not an ordinary project, in words for the person: the items of the generation API and the animations of the music mode
 * (`managed=all`), the projects that have the story of a film (`story`) and the ones made from a song (`videoclip`). Nothing for an ordinary project and for a kind the dashboard does not know yet (the server may add one): the row then draws no mark.
 */
export function projectKindLabel(kind: ProjectKind | string | undefined): string {
  switch (kind) {
    case 'generation':
      return $localize`:@@projectKind.generation:Generation`;
    case 'image_edit':
      return $localize`:@@projectKind.imageEdit:Image edit`;
    case 'video_edit':
      return $localize`:@@projectKind.videoEdit:Video edit`;
    case 'model_generation':
      return $localize`:@@projectKind.model:3D model`;
    case 'music_motion':
      return $localize`:@@projectKind.animation:Animation`;
    case 'story':
      return $localize`:@@projectKind.story:Story`;
    case 'videoclip':
      return $localize`:@@projectKind.videoclip:Videoclip`;
    default:
      return '';
  }
}

/** True for an animation of the music mode: a row that opens its piece, not the project editor. */
export const isAnimation = (kind: ProjectKind | string | undefined): boolean => kind === 'music_motion';

/** The words of the options of the Kind selector (the plural of what a row is called, since it picks which rows are listed). */
export function kindChoiceLabel(choice: KindChoice): string {
  switch (choice) {
    case 'ordinary':
      return $localize`:@@kindChoice.ordinary:Ordinary projects`;
    case 'story':
      return $localize`:@@kindChoice.story:Stories`;
    case 'videoclip':
      return $localize`:@@kindChoice.videoclip:Videoclips`;
    case 'generation':
      return $localize`:@@kindChoice.generation:Generations`;
    case 'image_edit':
      return $localize`:@@kindChoice.imageEdit:Image edits`;
    case 'video_edit':
      return $localize`:@@kindChoice.videoEdit:Video edits`;
    case 'model_generation':
      return $localize`:@@kindChoice.model:3D models`;
  }
}
