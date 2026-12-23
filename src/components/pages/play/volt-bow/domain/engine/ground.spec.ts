import { describe, expect, it } from 'vitest';
import type { RouteId } from '../volt-bow.types';
import { CANAL_Y, DECK, ROUTES, YARD_Y } from '../yard.constants';
import { groundY } from './ground';
import { routeLength, routePoint } from './route';

describe('groundY', () => {
  it('knows the yard, the canal and what is over them', () => {
    expect(groundY({ x: 3, y: 0, z: -9 })).toBe(YARD_Y);
    expect(groundY({ x: 5, y: 0, z: -22 })).toBe(CANAL_Y);
    expect(groundY({ x: 0, y: 3, z: 0 })).toBe(0);
  });

  it.each(Object.keys(ROUTES) as RouteId[])('is right under the feet of the raiders of the %s', (id) => {
    for (let at = 0; at < routeLength(id); at += 0.25) {
      const { pos } = routePoint(id, at, 0);
      const isOnDeck = id === 'bridge' && pos.z > DECK.from - 0.1 && pos.z < DECK.to + 0.1;
      if (!isOnDeck) expect(Math.abs(groundY(pos) - pos.y), `${at.toFixed(1)} m`).toBeLessThan(0.2);
    }
  });
});
