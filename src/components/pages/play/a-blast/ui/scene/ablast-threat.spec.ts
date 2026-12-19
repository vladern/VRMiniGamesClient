import { describe, expect, it } from 'vitest';
import type { AblastBullet } from '../../domain/ablast.engine';
import { edgeCue, findThreats, hitCueOpacity } from './ablast-threat';

const head = { x: 0, y: 1.6, z: 0 };

function shot(id: number, from: [number, number, number], vel: [number, number, number], fromPlayer = false): AblastBullet {
  return { id, fromPlayer, x: from[0], y: from[1], z: from[2], vx: vel[0], vy: vel[1], vz: vel[2], radius: 0.12, color: '#f0f', ttl: 5 };
}

describe('findThreats', () => {
  it('flags an enemy shot heading at the head with its time to impact', () => {
    const [t] = findThreats([shot(1, [0, 1.6, -10], [0, 0, 10])], head);
    expect(t.id).toBe(1);
    expect(t.ttc).toBeCloseTo(1, 6);
    expect(t.miss).toBeCloseTo(0, 6);
    expect(t.urgency).toBeGreaterThan(0.4);
  });

  it('ignores player shots, receding shots, far-future shots and clear misses', () => {
    const threats = findThreats(
      [
        shot(1, [0, 1.6, -10], [0, 0, 10], true),
        shot(2, [0, 1.6, -10], [0, 0, -10]),
        shot(3, [0, 1.6, -40], [0, 0, 10]),
        shot(4, [5, 1.6, -10], [0, 0, 10]),
      ],
      head,
    );
    expect(threats).toEqual([]);
  });

  it('detects shots coming from behind and sorts by soonest impact', () => {
    const threats = findThreats(
      [shot(1, [0, 1.6, -12], [0, 0, 10]), shot(2, [0, 1.6, 6], [0, 0, -10])],
      head,
    );
    expect(threats.map((t) => t.id)).toEqual([2, 1]);
    expect(threats[0].urgency).toBeGreaterThan(threats[1].urgency);
  });

  it('caps how many threats are returned', () => {
    const many = Array.from({ length: 8 }, (_, i) => shot(i, [0, 1.6, -5 - i], [0, 0, 10]));
    expect(findThreats(many, head, { max: 3 })).toHaveLength(3);
  });
});

describe('edgeCue', () => {
  const tan = Math.tan((35 * Math.PI) / 180);

  it('treats a point straight ahead as in view', () => {
    expect(edgeCue({ x: 0, y: 0, z: -5 }, tan, tan).inView).toBe(true);
  });

  it('points right for a threat on the right and pans right', () => {
    const cue = edgeCue({ x: 5, y: 0, z: 0 }, tan, tan);
    expect(cue.inView).toBe(false);
    expect(cue.angle).toBeCloseTo(0, 6);
    expect(cue.side).toBeCloseTo(1, 6);
  });

  it('points left for a threat behind-left', () => {
    const cue = edgeCue({ x: -3, y: 0, z: 4 }, tan, tan);
    expect(cue.inView).toBe(false);
    expect(Math.abs(cue.angle)).toBeCloseTo(Math.PI, 6);
    expect(cue.side).toBeLessThan(0);
  });

  it('points down for a threat directly behind', () => {
    const cue = edgeCue({ x: 0, y: 0, z: 6 }, tan, tan);
    expect(cue.inView).toBe(false);
    expect(cue.angle).toBeCloseTo(-Math.PI / 2, 6);
  });

  it('treats a point ahead but outside the cone as off view', () => {
    expect(edgeCue({ x: 4, y: 0, z: -2 }, tan, tan).inView).toBe(false);
    expect(edgeCue({ x: 0, y: 4, z: -2 }, tan, tan).angle).toBeCloseTo(Math.PI / 2, 6);
  });
});

describe('hitCueOpacity', () => {
  it('fades from full to zero over the duration', () => {
    expect(hitCueOpacity(0)).toBe(1);
    expect(hitCueOpacity(0.45)).toBeGreaterThan(0);
    expect(hitCueOpacity(0.45)).toBeLessThan(1);
    expect(hitCueOpacity(0.9)).toBe(0);
    expect(hitCueOpacity(-1)).toBe(0);
  });
});
