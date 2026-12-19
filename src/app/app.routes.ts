import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('../components/pages/hub/arcade-hub/ui/hub/hub.component').then((m) => m.HubComponent),
  },
  {
    path: 'play/blocks',
    loadComponent: () =>
      import('../components/pages/play/blocks/ui/tetris-page/tetris-page.component').then((m) => m.TetrisPageComponent),
  },
  {
    path: 'play/volley',
    loadComponent: () =>
      import('../components/pages/play/volley/ui/pong-page/pong-page.component').then((m) => m.PongPageComponent),
  },
  {
    path: 'play/a-blast',
    loadComponent: () =>
      import('../components/pages/play/a-blast/ui/ablast-page/ablast-page.component').then((m) => m.AblastPageComponent),
  },
  {
    path: 'play/pocket-ace',
    loadComponent: () =>
      import('../components/pages/play/pocket-ace/ui/pocket-ace-page/pocket-ace-page.component').then(
        (m) => m.PocketAcePageComponent
      ),
  },
  // Old paths: shared links and room invites keep working (query params are preserved).
  { path: 'play/tetris', redirectTo: 'play/blocks' },
  { path: 'play/pong', redirectTo: 'play/volley' },
  { path: '**', redirectTo: '' },
];
