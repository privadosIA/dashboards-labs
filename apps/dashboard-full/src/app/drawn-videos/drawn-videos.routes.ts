import { Routes } from '@angular/router';

/** The screens of the section, under `/drawn-videos`. */
export const drawnVideosRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./list/list-page.component').then((m) => m.DrawnVideosListComponent),
  },
  {
    path: 'new',
    loadComponent: () => import('./new/new-page.component').then((m) => m.NewDrawnVideoComponent),
  },
  {
    path: 'moves',
    loadComponent: () => import('./moves/moves-page.component').then((m) => m.DrawnMovesComponent),
  },
  {
    path: ':id',
    loadComponent: () => import('./video/video-page.component').then((m) => m.DrawnVideoPageComponent),
    // a change of a scene that is not applied is only on the page
    canDeactivate: [(page: { canLeave(): boolean | Promise<boolean> }) => page.canLeave()],
  },
];
