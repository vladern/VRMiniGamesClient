import type { SitePlace } from './site-place.types';

const PLACES: Readonly<Record<string, SitePlace>> = {
  '': 'home',
  games: 'games',
  friends: 'friends',
  rankings: 'rankings',
  play: 'play',
};

/** Tells which part of the site a URL belongs to. A game page is part of "games". */
export function sitePlaceOf(url: string): SitePlace {
  const first = url.split(/[?#]/)[0].split('/')[1] ?? '';
  return PLACES[first] ?? 'other';
}
