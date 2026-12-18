import { EnvironmentProviders, inject, makeEnvironmentProviders } from '@angular/core';
import { ApiClient } from '@lab/api-client';
import { STORY, ServerStory } from '@lab/story-kit';

import { STORY_STUDIO_OPTIONS, type StoryStudioOptions } from './core/options';

/**
 * Provide it once, with the dashboard's language and the name it gives itself to the server. The screens then talk to the server the person connected to
 * (through `ApiClient`) over `@lab/story-kit`.
 */
export function provideStoryStudio(options: StoryStudioOptions): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: STORY_STUDIO_OPTIONS, useValue: options },
    { provide: STORY, useFactory: () => new ServerStory(inject(ApiClient)) },
  ]);
}
