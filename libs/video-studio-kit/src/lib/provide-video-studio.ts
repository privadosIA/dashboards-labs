import { EnvironmentProviders, inject, makeEnvironmentProviders, signal } from '@angular/core';
import { ApiClient } from '@lab/api-client';
import { BLENDER_SCENE_PORT, InMemoryBlenderScene, provideBlenderAvailable, provideBlenderScene } from '@lab/blender-scene-kit';

import { VIDEO_STUDIO_OPTIONS, type VideoStudioOptions } from './core/options';
import { VIDEO_HISTORY } from './history/history.port';
import { InMemoryVideoHistory } from './history/in-memory.history';
import { ServerVideoHistory } from './history/server.history';
import { InMemoryMotionLibrary } from './motions/in-memory.adapter';
import { ServerMotionLibrary } from './motions/server.adapter';
import { MOTION_LIBRARY } from './motions/tokens';
import { InMemoryImageEdit } from './retouch/in-memory.adapter';
import { ServerImageEdit } from './retouch/server.adapter';
import { IMAGE_EDIT } from './retouch/tokens';
import { InMemoryVideoEdit } from './video-edit/in-memory.adapter';
import { ServerVideoEdit } from './video-edit/server.adapter';
import { VIDEO_EDIT } from './video-edit/tokens';
import { ServerBlenderScene } from './video/blender-scene';
import { InMemoryVideoGeneration } from './video/in-memory.adapter';
import { ServerVideoGeneration } from './video/server.adapter';
import { VIDEO_GENERATION } from './video/tokens';

/**
 * Provide it once, with the dashboard's language and the name it gives itself to the server. The studio then talks to the
 * server the person connected to (through `ApiClient`), or to adapters that keep their history in the session storage when
 * `memory` is set.
 */
export function provideVideoStudio(options: VideoStudioOptions): EnvironmentProviders {
  const { client, memory, allClients } = options;
  return makeEnvironmentProviders([
    { provide: VIDEO_STUDIO_OPTIONS, useValue: options },
    provideBlenderScene({ lang: options.lang }),
    // The in-memory studio draws its 3D scenes itself: they are always there.
    ...(memory ? [provideBlenderAvailable(() => signal(true))] : []),
    { provide: BLENDER_SCENE_PORT, useFactory: () => (memory ? new InMemoryBlenderScene() : new ServerBlenderScene(inject(ApiClient))) },
    { provide: IMAGE_EDIT, useFactory: () => (memory ? new InMemoryImageEdit() : new ServerImageEdit(inject(ApiClient), { client })) },
    { provide: MOTION_LIBRARY, useFactory: () => (memory ? new InMemoryMotionLibrary() : new ServerMotionLibrary(inject(ApiClient))) },
    { provide: VIDEO_EDIT, useFactory: () => (memory ? new InMemoryVideoEdit() : new ServerVideoEdit(inject(ApiClient), { client, ...(allClients ? { allClients } : {}) })) },
    { provide: VIDEO_HISTORY, useFactory: () => (memory ? new InMemoryVideoHistory(inject(VIDEO_GENERATION), inject(VIDEO_EDIT)) : new ServerVideoHistory(inject(ApiClient), { client, ...(allClients ? { allClients } : {}) })) },
    { provide: VIDEO_GENERATION, useFactory: () => (memory ? new InMemoryVideoGeneration({ storage: sessionStorage }) : new ServerVideoGeneration(inject(ApiClient), { client, ...(allClients ? { allClients } : {}) })) },
  ]);
}
