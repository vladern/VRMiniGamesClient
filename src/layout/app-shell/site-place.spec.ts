import { describe, expect, it } from 'vitest';
import { sitePlaceOf } from './site-place';

describe('sitePlaceOf', () => {
  it.each([
    ['', 'home'],
    ['/', 'home'],
    ['/#rankings', 'home'],
    ['/games', 'games'],
    ['/games/volt-akimbo', 'games'],
    ['/friends?game=cyber-volley', 'friends'],
    ['/rankings', 'rankings'],
    ['/play/volley?room=AB12&role=guest', 'play'],
    ['/nope', 'other'],
  ])('places %s in %s', (url, place) => expect(sitePlaceOf(url)).toBe(place));
});
