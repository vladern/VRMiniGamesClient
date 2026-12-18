import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/hub/hub.component').then((m) => m.HubComponent),
  },
  {
    path: 'play/blocks',
    loadComponent: () =>
      import('./games/tetris/ui/tetris-page.component').then((m) => m.TetrisPageComponent),
  },
  {
    path: 'play/volley',
    loadComponent: () =>
      import('./games/pong/ui/pong-page.component').then((m) => m.PongPageComponent),
  },
  {
    path: 'play/a-blast',
    loadComponent: () =>
      import('./games/ablast/ui/ablast-page.component').then((m) => m.AblastPageComponent),
  },
  // Old paths: shared links and room invites keep working (query params are preserved).
  { path: 'play/tetris', redirectTo: 'play/blocks' },
  { path: 'play/pong', redirectTo: 'play/volley' },
  { path: '**', redirectTo: '' },
];
