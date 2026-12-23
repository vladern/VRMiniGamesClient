import { describe, expect, it } from 'vitest';
import { distance, length } from '../../../domain/engine/vec';
import { hangFrom, swing } from './charm-swing';

const LONG = 0.1;
const DT = 1 / 72;

describe('swing', () => {
  it('hangs straight down while the bow is still', () => {
    const weight = hangFrom({ x: 0, y: 1.5, z: 0 }, LONG);
    for (let i = 0; i < 100; i++) expect(swing(weight, { x: 0, y: 1.5, z: 0 }, LONG, DT).y).toBeCloseTo(-1);
  });

  it('stays behind when the bow moves, and calms down after it', () => {
    const weight = hangFrom({ x: 0, y: 1.5, z: 0 }, LONG);
    const knot = { x: 0, y: 1.5, z: 0 };
    for (let i = 0; i < 6; i++) {
      knot.x += 0.02;
      swing(weight, knot, LONG, DT);
      expect(distance(weight.at, knot)).toBeCloseTo(LONG);
    }
    expect(swing(weight, knot, LONG, DT).x).toBeLessThan(-0.3);
    for (let i = 0; i < 400; i++) swing(weight, knot, LONG, DT);
    expect(swing(weight, knot, LONG, DT).y).toBeCloseTo(-1, 2);
  });

  it('goes with the bow when it jumps', () => {
    const weight = hangFrom({ x: 0, y: 1.5, z: 0 }, LONG);
    expect(swing(weight, { x: 5, y: 1, z: 2 }, LONG, DT).y).toBeCloseTo(-1);
    expect(length(weight.speed)).toBeLessThan(0.2);
  });

  it('stands a long frame and a frame without time', () => {
    const weight = hangFrom({ x: 0, y: 1.5, z: 0 }, LONG);
    for (const dt of [0, 2, 0]) expect(swing(weight, { x: 0.05, y: 1.5, z: 0 }, LONG, dt).y).toBeLessThan(0);
  });
});
