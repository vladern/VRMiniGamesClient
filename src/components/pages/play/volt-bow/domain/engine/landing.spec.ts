import { describe, expect, it } from 'vitest';
import { VoltBowEngine } from '../volt-bow.engine';
import type { Vec3 } from '../volt-bow.types';
import { SIGHT } from '../../ui/scene/bow/sight-glass.constants';
import { REST_OVER_GRIP_M } from '../../ui/input/hand-axes.constants';
import { drawBow } from './bow-draw';
import { landing } from './landing';
import { cross, distance, dot, sub, unit } from './vec';

const REST: Vec3 = { x: 0, y: 1.5, z: -0.45 };

describe('landing', () => {
  it('is where the arrow ends up', () => {
    const engine = new VoltBowEngine();
    const shot = { pos: REST, dir: unit({ x: 0.1, y: -0.12, z: -1 }), pull: 1 };
    const at = landing({ rest: shot.pos, forward: shot.dir, pull: 1 }, engine.getState());
    engine.loose({ ...shot, isCharged: false });
    const hit = Array.from({ length: 180 }, () => engine.step(1 / 60)).flat().find(({ type }) => type === 'ground' || type === 'ricochet');
    expect(distance(hit!.at!, at)).toBeLessThan(0.35);
  });

  it('is seen through the ring of the bow by the eye over the hand that draws, near and far', () => {
    const state = new VoltBowEngine().getState();
    const eye = { x: 0.03, y: 1.6, z: 0.02 };
    for (const lift of [-0.06, -0.02, 0.01]) {
      // The hand of the bow goes up and down; the other one stays by the chin.
      const rest = { x: 0.03, y: 1.38 + lift, z: -0.6 };
      const { dir, pull } = drawBow({ rest, hand: { x: 0.07, y: 1.48, z: 0.1 }, eye, heldS: 1, startDir: { x: 0, y: 0, z: -1 } });
      expect(pull).toBeGreaterThan(0.95);
      const at = landing({ rest, forward: dir, pull }, state);
      const across = unit(cross(dir, { x: 0, y: 1, z: 0 }));
      const over = cross(across, dir);
      const way = unit(sub(at, eye));
      const toRing = dot(sub(rest, eye), dir) - SIGHT.z;
      const seen = { x: eye.x + (way.x * toRing) / dot(way, dir), y: eye.y + (way.y * toRing) / dot(way, dir), z: eye.z + (way.z * toRing) / dot(way, dir) };
      const off = sub(seen, rest);
      const miss = Math.hypot(dot(off, across), dot(off, over) - (SIGHT.y - REST_OVER_GRIP_M));
      expect(miss, `at ${distance(eye, at).toFixed(1)} m`).toBeLessThan(SIGHT.r);
    }
  });
});
