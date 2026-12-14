import { InjectionToken } from '@angular/core';
import type { Lang } from '@lab/forms-kit';

export interface VideoclipOptions {
  /** The language of every text of the videoclip screens (the dashboard's own). */
  lang: Lang;
  /** The name the dashboard gives itself to the server (`^[a-z0-9-]{1,32}$`). */
  client?: string;
  /** The in-memory adapter: the whole flow can be walked with no server at all. */
  memory?: boolean;
  /** The router commands of a music-motion piece (`id => ['/pieces', id]`): after **Use these clips** a link leads back to that piece. Without it there is none. */
  pieceLink?: (pieceId: string) => readonly string[];
  /** The router commands of a project (`id => ['/projects', id, 'editor']`): the list of the projects made from a song links to each. Without it there is no link. */
  projectLink?: (projectId: string) => readonly string[];
  /** The router commands of a run (`id => ['/runs', id]`): pressing **Run** leads to it, and a link to it stays while it goes. Without it the run is followed in the step. */
  runLink?: (runId: string) => readonly string[];
  /** Where the dashboard downloads models (a router path, `/models`): a missing editing model then offers a link there. */
  modelsLink?: string;
}

export const VIDEOCLIP_OPTIONS = new InjectionToken<VideoclipOptions>('VIDEOCLIP_OPTIONS');

/** Where the host mounted the routes (`''` at its root, `'/videoclip'` under a section): the screens link to each other from it. */
export const VIDEOCLIP_BASE = new InjectionToken<string>('VIDEOCLIP_BASE', { providedIn: 'root', factory: () => '' });
