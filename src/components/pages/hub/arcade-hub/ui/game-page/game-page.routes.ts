import type { Routes } from '@angular/router';
import { HUB_CATALOG } from '../../domain/hub-catalog';

/** One fixed route per game, so an unknown name under /games is a real "not found". */
export const GAME_PAGE_ROUTES: Routes = HUB_CATALOG.map((game) => ({
  path: game.pagePath.slice(1),
  data: { gameId: game.id },
  loadComponent: () => import('./game-page.component').then((m) => m.GamePageComponent),
}));
