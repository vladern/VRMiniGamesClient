import type { Routes } from '@angular/router';
import { GAME_PAGE_ROUTES } from '../components/pages/hub/arcade-hub/ui/game-page/game-page.routes';

const loadNotFound = () =>
  import('../components/pages/hub/arcade-hub/ui/not-found/not-found.component').then((m) => m.NotFoundComponent);

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('../components/pages/hub/arcade-hub/ui/hub/hub.component').then((m) => m.HubComponent),
  },
  {
    path: 'games',
    loadComponent: () =>
      import('../components/pages/hub/arcade-hub/ui/games-page/games-page.component').then((m) => m.GamesPageComponent),
  },
  ...GAME_PAGE_ROUTES,
  {
    path: 'friends',
    loadComponent: () =>
      import('../components/pages/hub/arcade-hub/ui/friends-page/friends-page.component').then((m) => m.FriendsPageComponent),
  },
  {
    path: 'rankings',
    loadComponent: () =>
      import('../components/pages/hub/arcade-hub/ui/rankings-page/rankings-page.component').then((m) => m.RankingsPageComponent),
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
    path: 'play/volt-akimbo',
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
  {
    path: 'play/volt-bow',
    loadComponent: () =>
      import('../components/pages/play/volt-bow/ui/volt-bow-page/volt-bow-page.component').then((m) => m.VoltBowPageComponent),
  },
  {
    path: 'play/volt-cinema',
    loadComponent: () =>
      import('../components/pages/play/relieve/ui/relieve-page/relieve-page.component').then((m) => m.RelievePageComponent),
  },
  // Old paths: shared links and room invites keep working (query params are preserved).
  { path: 'play/tetris', redirectTo: 'play/blocks' },
  { path: 'play/pong', redirectTo: 'play/volley' },
  { path: 'play/a-blast', redirectTo: 'play/volt-akimbo' },
  // Prerendered, then published as 404.html by scripts/finish-build.mjs.
  { path: '404', loadComponent: loadNotFound },
  { path: '**', loadComponent: loadNotFound },
];
