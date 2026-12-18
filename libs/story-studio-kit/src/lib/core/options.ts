import { InjectionToken } from '@angular/core';
import type { Lang } from '@lab/forms-kit';

export interface StoryStudioOptions {
  /** The language of every text of the story screens (the dashboard's own). */
  lang: Lang;
  /** The name the dashboard gives itself to the server (`^[a-z0-9-]{1,32}$`). */
  client?: string;
  /** Where a run of the host is seen (`/runs/<id>`): the step Film links to the run it starts. Absent: it names the run and does not link. */
  runLink?: (id: string) => string;
}

export const STORY_STUDIO_OPTIONS = new InjectionToken<StoryStudioOptions>('STORY_STUDIO_OPTIONS');

/** Where the host mounted the routes (`''` at its root, `'/story'` under a section): the screens link to each other from it. */
export const STORY_BASE = new InjectionToken<string>('STORY_BASE', { providedIn: 'root', factory: () => '' });
