import { ImportResult } from '../../core/api.models';

/** Where a project that was just imported opens: songs are written in the studio, 3D models in theirs, the rest in the scene editor. */
export function importedRoute(created: ImportResult): string[] {
  return ['/projects', created.id, created.mode === 'music' ? 'music' : created.mode === 'models3d' ? 'models3d' : 'editor'];
}
