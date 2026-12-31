import { EnvironmentProviders, InjectionToken, inject, makeEnvironmentProviders, provideAppInitializer, provideEnvironmentInitializer } from '@angular/core';
import { API_CLIENT_CONFIG } from '@lab/api-client';

import { ConnectionService } from './connection.service';
import { DialogDrag } from './dialog-drag';
import { MediaRecovery } from './media-recovery.service';
import type { ConnectionLang } from './texts';

export interface ServerConnectionOptions {
  /** The language of the dialog and the button (the dashboard's own). */
  lang: ConnectionLang;
  /** Where the model that checks the age is chosen and installed, when the dashboard has that screen. */
  ageModelLink?: AgeModelLink;
  /** Where the installation of the server is managed (the people detector of the age check is added there), when the dashboard has that screen. */
  ageDetectorLink?: AgeModelLink;
}

/** A route and the anchor of the card in it. */
export interface AgeModelLink {
  path: string;
  fragment?: string;
}

export const SERVER_CONNECTION_LANG = new InjectionToken<ConnectionLang>('SERVER_CONNECTION_LANG');
export const AGE_MODEL_LINK = new InjectionToken<AgeModelLink>('AGE_MODEL_LINK');
export const AGE_DETECTOR_LINK = new InjectionToken<AgeModelLink>('AGE_DETECTOR_LINK');

/**
 * Provide it once instead of `provideApiClient`: the API client then talks to the saved server with the saved token
 * (the page is reloaded when they change, so reading them at start is enough), and nothing else gets the token. When
 * nothing was saved, a `config.json` next to the page gives the server and the token to start with.
 */
export function provideServerConnection(options: ServerConnectionOptions): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: SERVER_CONNECTION_LANG, useValue: options.lang },
    ...(options.ageModelLink ? [{ provide: AGE_MODEL_LINK, useValue: options.ageModelLink }] : []),
    ...(options.ageDetectorLink ? [{ provide: AGE_DETECTOR_LINK, useValue: options.ageDetectorLink }] : []),
    // every dialog of the dashboard can be moved by its title
    provideEnvironmentInitializer(() => inject(DialogDrag).start()),
    // a video or a picture whose ticket died with a restarted server is asked for again
    provideEnvironmentInitializer(() => inject(MediaRecovery).start()),
    // A deployment's config.json is known before the first call to the API, which is made after the initializers.
    provideAppInitializer(() => inject(ConnectionService).loadDefaults()),
    {
      provide: API_CLIENT_CONFIG,
      useFactory: () => {
        const connection = inject(ConnectionService);
        return { baseUrl: connection.server(), token: () => connection.token() };
      },
    },
  ]);
}
