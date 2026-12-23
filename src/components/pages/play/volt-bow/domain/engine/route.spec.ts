import { describe, expect, it } from 'vitest';
import type { RouteId } from '../volt-bow.types';
import { GATE, ROUTES } from '../yard.constants';
import { routeLength, routePoint } from './route';
import { distance } from './vec';

const IDS = Object.keys(ROUTES) as RouteId[];

describe('routes', () => {
  it.each(IDS)('%s ends in front of the gate and looks at it', (id) => {
    const { pos, yaw } = routePoint(id, routeLength(id), 0);
    expect(distance(pos, { ...GATE, y: pos.y })).toBeLessThan(1.5);
    expect(Math.sin(yaw)).toBeGreaterThan(0.8);
  });

  it.each(IDS)('%s has no jumps, also at the side of the way', (id) => {
    for (let at = 0; at < routeLength(id); at += 0.1) {
      expect(distance(routePoint(id, at, 0.7).pos, routePoint(id, at + 0.1, 0.7).pos)).toBeLessThan(0.2);
    }
  });

  it('puts a positive lane at the right hand of the raider', () => {
    const { pos } = routePoint('bridge', 3, 0.5);
    expect(pos.x).toBeCloseTo(ROUTES.bridge[0].x - 0.5);
  });
});
