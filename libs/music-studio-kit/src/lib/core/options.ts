import { InjectionToken } from '@angular/core';
import type { Lang } from '@lab/forms-kit';

export interface MusicStudioOptions {
  /** The language of every text of the studio (the dashboard's own). */
  lang: Lang;
  /** The name the dashboard gives itself to the server on every song it makes (`^[a-z0-9-]{1,32}$`); `dashboard` when none. */
  client?: string;
  /** The history lists the songs every dashboard made, not only this one's: for a host that gathers everything. */
  allClients?: boolean;
  /**
   * Where the host mounts the videoclip of a song (a router path, `/videoclip`): a finished song then offers a link to it. Without it there is none. The kit does not
   * know the videoclip: it only builds the address `<base>/song/<project>/<track>/<variant>`.
   */
  videoclipBase?: string;
  /** The in-memory adapter, which needs no server and keeps the history in the session storage, instead of the server's. */
  memory?: boolean;
}

export const MUSIC_STUDIO_OPTIONS = new InjectionToken<MusicStudioOptions>('MUSIC_STUDIO_OPTIONS');
