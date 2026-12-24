import { describe, expect, it } from 'vitest';
import { ViewTurn } from '../../../../../shared/aframe/view-turn';
import type { AblastEnemy } from '../../domain/ablast.types';
import { fromView, onScreen, rayThrough, toView } from './flat-view';
import type { FlatView } from './flat-view.types';
import { nextTarget } from './next-target';

const PHONE: FlatView = { eye: { x: 0, y: 1.6, z: 0 }, halfWidth: 0.8, halfHeight: 0.87, horizon: 50 };
const COURT: FlatView = { eye: { x: 1, y: 1.55, z: 0.5 }, halfWidth: 1.05, halfHeight: 0.64, horizon: 56 };
const enemy = (degrees: number, y = 2): AblastEnemy =>
  ({ x: Math.sin((degrees * Math.PI) / 180) * 8, y, z: -Math.cos((degrees * Math.PI) / 180) * 8 }) as AblastEnemy;

describe('flat view', () => {
  it('sees to the right what the view turns away from', () => {
    expect(toView({ x: 3, y: 1.6, z: 0 }, PHONE.eye, 0)).toMatchObject({ right: 3, up: 0 });
    const turned = toView({ x: 3, y: 1.6, z: 0 }, PHONE.eye, Math.PI / 2);
    expect(turned.right).toBeCloseTo(0);
    expect(turned.ahead).toBeCloseTo(3);
  });

  it('moves the way the player sees', () => {
    const ahead = fromView(0, -1, Math.PI / 2);
    expect(ahead.x).toBeCloseTo(1);
    expect(ahead.z).toBeCloseTo(0);
  });

  it('shoots at what is under the crosshair', () => {
    for (const view of [PHONE, COURT]) {
      for (const turn of [0, 0.5, -0.7]) {
        const target = { x: turn * 6, y: 2.6, z: -5 };
        const { origin, dir } = rayThrough(onScreen(target, view, turn)!, view, turn);
        const reach = (target.y - origin.y) / dir.y;
        expect(origin.x + dir.x * reach).toBeCloseTo(target.x);
        expect(origin.z + dir.z * reach).toBeCloseTo(target.z);
      }
    }
  });
});

describe('nextTarget', () => {
  const turn = new ViewTurn((82 * Math.PI) / 180);
  const next = (x: number, degrees: number[]) =>
    nextTarget({ x, y: 50 }, { enemies: degrees.map((d) => enemy(d)), pickups: [] }, PHONE, turn);

  it('goes from left to right, and back to the first', () => {
    const first = next(100, [40, -60, 0])!;
    const second = next(first.x, [40, -60, 0])!;
    const third = next(second.x, [40, -60, 0])!;
    expect(first.x).toBeLessThan(50);
    expect(second.x).toBeCloseTo(50, 0);
    expect(third.x).toBeGreaterThan(50);
    expect(next(third.x, [40, -60, 0])).toEqual(first);
  });

  it('ends up right on a target that was out of the screen', () => {
    const point = next(0, [67])!;
    const seen = onScreen(enemy(67), PHONE, turn.angleFor(point.x / 50 - 1, PHONE.halfWidth))!;
    expect(seen.x).toBeCloseTo(point.x, 0);
    expect(seen.y).toBeCloseTo(point.y, 0);
  });

  it('has nowhere to go without targets', () => {
    expect(next(50, [])).toBeNull();
  });
});
