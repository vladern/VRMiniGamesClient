import { describe, expect, it } from 'vitest';
import { HOUSE_LIGHTS, dimLights } from './house-lights';
import { ROOM_PLAN } from './room-plan';
import { screenShape } from './screen-shape';
import { BEST_SEAT, seatPlace } from './seat-place';

describe('seats', () => {
  it('puts the best one in the middle, about 10 m from the screen', () => {
    const { x, y, z, turn } = seatPlace(BEST_SEAT);
    expect([x, turn]).toEqual([0, 0]);
    expect(y).toBeCloseTo(1.26);
    expect(z).toBeGreaterThan(9.5);
    expect(z).toBeLessThan(11.5);
  });

  it('bends the rows and turns the seats towards the screen', () => {
    const middle = seatPlace({ row: 0, column: 5 });
    const right = seatPlace({ row: 0, column: 10 });
    expect(right.z).toBeLessThan(middle.z);
    expect(right.turn).toBeGreaterThan(0);
  });

  it('lets every seat see the whole screen over the ones ahead', () => {
    const backrest = 1.12;
    const { bottom } = { bottom: screenShape(16 / 9, { size: 0, nearer: 0 }).centerY - 5.63 / 2 };
    for (let row = 1; row < ROOM_PLAN.rows; row++) {
      const seat = seatPlace({ row, column: 5 });
      const ahead = seatPlace({ row: row - 1, column: 5 });
      const eye = seat.y + ROOM_PLAN.eyeHeight;
      const lineOverSeat = eye + ((bottom - eye) * (seat.z - ahead.z)) / seat.z;
      expect(lineOverSeat).toBeGreaterThan(ahead.y + backrest);
    }
  });
});

describe('screenShape', () => {
  const asBuilt = { size: 0, nearer: 0 };

  it('fits any film in the same space', () => {
    expect(screenShape(16 / 9, asBuilt).width).toBeCloseTo(10, 1);
    expect(screenShape(2.39, asBuilt)).toMatchObject({ width: 10, z: 0 });
    expect(screenShape(9 / 16, asBuilt).height).toBeCloseTo(5.63);
  });

  it('grows upwards, away from the controls', () => {
    const bottom = ({ centerY, height }: { centerY: number; height: number }): number => centerY - height / 2;
    const normal = screenShape(16 / 9, asBuilt);
    const bigger = screenShape(16 / 9, { size: 2, nearer: 1 });
    expect(bigger.width).toBeCloseTo(normal.width * 1.2);
    expect(bottom(bigger)).toBeCloseTo(bottom(normal));
    expect(bigger.z).toBeGreaterThan(0);
  });
});

describe('dimLights', () => {
  const after = (level: number, goal: number, seconds: number): number => {
    for (let i = 0; i < seconds * 10; i++) level = dimLights(level, goal, 0.1);
    return level;
  };

  it('takes its time, and stops where it should', () => {
    expect(after(HOUSE_LIGHTS.open, HOUSE_LIGHTS.film, 2)).toBeGreaterThan(HOUSE_LIGHTS.film * 2);
    expect(after(HOUSE_LIGHTS.open, HOUSE_LIGHTS.film, 5)).toBe(HOUSE_LIGHTS.film);
    expect(after(HOUSE_LIGHTS.film, HOUSE_LIGHTS.paused, 2)).toBe(HOUSE_LIGHTS.paused);
  });
});
