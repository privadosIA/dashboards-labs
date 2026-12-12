import type { Routes } from '@angular/router';

import { VIDEOCLIP_BASE } from './core/options';

export interface VideoclipRoutesOptions {
  /** Where the host mounts the routes: `''` at its root (the default), `'/videoclip'` under a section. The screens link to each other from it. */
  base?: string;
}

/**
 * The page of a song's videoclip at `song/:project/:track/:variant` (the triple the chop endpoints take: the project, the `track_id` and the
 * 0-based version). A host mounts it at its root or under a section
 * (`loadChildren: () => import('@lab/videoclip-kit').then((m) => m.videoclipRoutes({ base: '/videoclip' }))`) and gives `base` the same address.
 * It needs `provideVideoclip` at the start of the application; the screens load with the first one that opens.
 */
export function videoclipRoutes(options: VideoclipRoutesOptions = {}): Routes {
  const base = options.base ?? '';
  return [
    {
      path: '',
      providers: [{ provide: VIDEOCLIP_BASE, useValue: base }],
      children: [{ path: 'song/:project/:track/:variant', loadComponent: () => import('./videoclip/videoclip.page').then((m) => m.VideoclipPage) }],
    },
  ];
}
