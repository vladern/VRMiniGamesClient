import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/hub/hub.component').then((m) => m.HubComponent),
  },
  {
    path: 'play/tetris',
    loadComponent: () =>
      import('./games/tetris/ui/tetris-page.component').then((m) => m.TetrisPageComponent),
  },
  {
    path: 'play/pong',
    loadComponent: () =>
      import('./games/pong/ui/pong-page.component').then((m) => m.PongPageComponent),
  },
  {
    path: 'play/a-blast',
    loadComponent: () =>
      import('./games/ablast/ui/ablast-page.component').then((m) => m.AblastPageComponent),
  },
  { path: '**', redirectTo: '' },
];
