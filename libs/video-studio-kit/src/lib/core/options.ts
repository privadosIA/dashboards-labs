import { InjectionToken } from '@angular/core';
import type { Lang } from '@lab/forms-kit';

export interface VideoStudioOptions {
  /** The language of every text of the studio (the dashboard's own). */
  lang: Lang;
  /** The name the dashboard gives itself to the server on what it generates, edits and retouches (`^[a-z0-9-]{1,32}$`). */
  client?: string;
  /** The history of generations and video edits lists what every dashboard made, not only this one's: for a gallery. */
  allClients?: boolean;
  /** Where the dashboard downloads models (a router path, `/models`): a model that is not installed then offers a link there. */
  modelsLink?: string;
  /** The in-memory adapters, which need no server and keep the history in the session storage, instead of the server's. */
  memory?: boolean;
}

export const VIDEO_STUDIO_OPTIONS = new InjectionToken<VideoStudioOptions>('VIDEO_STUDIO_OPTIONS');
