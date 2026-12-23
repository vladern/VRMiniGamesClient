import { describe, expect, it } from 'vitest';
import { distance } from '../../../domain/engine/vec';
import { newRaider } from '../../../domain/engine/raider-march';
import type { Raider, RaiderKind, Vec3 } from '../../../domain/volt-bow.types';
import { YARD_Y } from '../../../domain/yard.constants';
import { LEGS } from './raider-legs.constants';
import { newWalk, stepWalk } from './raider-walk';

const DT = 1 / 72;
const raiderOf = (kind: RaiderKind): Raider => ({ ...newRaider(1, kind, 'ramp', 0, 1), pos: { x: -6, y: YARD_Y, z: -9 }, yaw: Math.PI / 2 });

/** Walks to +X and calls `each` after every frame. */
function go(raider: Raider, walk: ReturnType<typeof newWalk>, seconds: number, speed: number, each: () => void = () => undefined): void {
  for (let t = 0; t < seconds; t += DT) {
    raider.pos = { ...raider.pos, x: raider.pos.x + speed * DT };
    raider.walked += speed * DT;
    stepWalk(walk, raider, DT);
    each();
  }
}

describe.each(['grunt', 'guard', 'brute'] as const)('the run of a %s', (kind) => {
  const { speed } = raiderOf(kind);

  it('keeps every foot nailed to the ground while it rests, and lifts it to step', () => {
    const raider = raiderOf(kind);
    const walk = newWalk(raider);
    let before: (Vec3 | null)[] = [];
    let highest = 0;
    go(raider, walk, 4, speed, () => {
      walk.feet.forEach(({ at, air }, i) => {
        if (air === null && before[i]) expect(distance(at, before[i]!)).toBe(0);
        if (air === null) expect(at.y).toBeCloseTo(YARD_Y);
        highest = Math.max(highest, at.y - YARD_Y);
      });
      before = walk.feet.map(({ at, air }) => (air === null ? at : null));
    });
    expect(highest).toBeCloseTo(LEGS[kind].step, 1);
  });

  it(kind === 'brute' ? 'always stands on three feet or more' : 'runs: there are moments with no foot on the ground', () => {
    const raider = raiderOf(kind);
    const walk = newWalk(raider);
    let flying = 0;
    let fewest = 9;
    go(raider, walk, 1, speed);
    go(raider, walk, 3, speed, () => {
      const down = walk.feet.filter(({ air }) => air === null).length;
      fewest = Math.min(fewest, down);
      flying += down === 0 ? DT : 0;
    });
    if (kind === 'brute') expect(fewest).toBeGreaterThanOrEqual(3);
    else expect(flying).toBeGreaterThan(0.3);
  });

  it('keeps its feet within reach of its legs', () => {
    const { legs, hipY, ankle, thigh, shin } = LEGS[kind];
    const raider = raiderOf(kind);
    const walk = newWalk(raider);
    go(raider, walk, 1, speed);
    go(raider, walk, 4, speed, () => {
      walk.feet.forEach(({ at }, i) => {
        const { x, z } = legs[i].hip;
        const hip = { x: raider.pos.x + z, y: YARD_Y + hipY, z: raider.pos.z - x };
        expect(distance(hip, { ...at, y: at.y + ankle })).toBeLessThan(thigh + shin);
      });
    });
  });

  it('ends with its feet in their place when it stops', () => {
    const raider = raiderOf(kind);
    const walk = newWalk(raider);
    go(raider, walk, 2.3, speed);
    go(raider, walk, 3, 0);
    walk.feet.forEach(({ at, air }, i) => {
      const { x, z } = LEGS[kind].legs[i].foot;
      expect(air).toBeNull();
      expect(Math.hypot(at.x - raider.pos.x - z, at.z - raider.pos.z + x)).toBeLessThan(0.1);
    });
  });
});
