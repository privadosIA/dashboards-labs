import { InjectionToken } from '@angular/core';

import type { StoryPort } from './port';

/** The port the screens make a film from a story through. A host binds it with `ServerStory` over its API client. */
export const STORY = new InjectionToken<StoryPort>('STORY');
