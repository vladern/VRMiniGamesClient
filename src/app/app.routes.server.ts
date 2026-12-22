import { RenderMode, type ServerRoute } from '@angular/ssr';

/** Which pages the build writes as HTML. The games need a browser, so they start from an empty page. */
export const serverRoutes: ServerRoute[] = [
  { path: 'play/**', renderMode: RenderMode.Client },
  { path: '', renderMode: RenderMode.Prerender },
  { path: 'games', renderMode: RenderMode.Prerender },
  { path: 'games/**', renderMode: RenderMode.Prerender },
  { path: 'friends', renderMode: RenderMode.Prerender },
  { path: 'rankings', renderMode: RenderMode.Prerender },
  { path: '404', renderMode: RenderMode.Prerender },
  { path: '**', renderMode: RenderMode.Client },
];
