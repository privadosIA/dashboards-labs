import type { Routes } from '@angular/router';

import { STORY_BASE } from './core/options';

export interface StoryRoutesOptions {
  /** Where the host mounts the routes: `''` at its root (the default), `'/story'` under a section. The screens link to each other from it. */
  base?: string;
}

/**
 * The page of the story of a project at `:project`. A host mounts it at its root or under a section
 * (`loadChildren: () => import('@lab/story-studio-kit').then((m) => m.storyRoutes({ base: '/story' }))`) and gives `base` the same address.
 * It needs `provideStoryStudio` at the start of the application; the screens load with the first one that opens.
 */
export function storyRoutes(options: StoryRoutesOptions = {}): Routes {
  const base = options.base ?? '';
  return [
    {
      path: '',
      providers: [{ provide: STORY_BASE, useValue: base }],
      children: [{ path: ':project', loadComponent: () => import('./story/story.page').then((m) => m.StoryPage) }],
    },
  ];
}
