import { describe, expect, it } from 'vitest';
import { BEST_SEAT } from '../room/seat-place';
import { apart, plus, turned } from '../snacks/points';
import type { Pose, Sitting } from './company.types';
import { restingHead } from './resting-head';
import { sitUnder } from './sit-under';
import { angleBetween } from './ways';

const DEGREES = Math.PI / 180;
const NECK = { x: 0, y: -0.12, z: 0.05 };
const UP = { x: 0, y: 1, z: 0 };
const rest = restingHead(BEST_SEAT);
const yawed = (angle: number): Pose => ({ ...rest, turn: [0, Math.sin((angle * DEGREES) / 2), 0, Math.cos((angle * DEGREES) / 2)] });
const pitched = (angle: number): Pose => ({ ...rest, turn: [Math.sin((angle * DEGREES) / 2), 0, 0, Math.cos((angle * DEGREES) / 2)] });
/** Degrees between the tops of two. */
const bend = (a: Pose, b: Pose): number => angleBetween(turned(UP, a.turn), turned(UP, b.turn)) / DEGREES;
/** After looking there for a while. */
const settle = (head: Pose): Sitting => {
  let sitting = sitUnder(rest, BEST_SEAT, NECK, null, 0);
  for (let i = 0; i < 200; i++) sitting = sitUnder(head, BEST_SEAT, NECK, sitting.shoulders, 1 / 60);
  return sitting;
};

describe('sitUnder', () => {
  it('sits straight under a head that rests', () => {
    const { head, body, stretch } = sitUnder(rest, BEST_SEAT, NECK, null, 0);
    expect(stretch).toBeCloseTo(1, 5);
    expect(apart(body.at, rest.at)).toBeCloseTo(0, 5);
    head.turn.forEach((value, i) => expect(value).toBeCloseTo(rest.turn[i], 5));
    body.turn.forEach((value, i) => expect(value).toBeCloseTo(rest.turn[i], 5));
  });

  it('turns the shoulders a little, and never leaves the neck beyond its limit', () => {
    expect(settle(yawed(30)).shoulders / DEGREES).toBeCloseTo(10.5, 1);
    for (const angle of [-170, -120, -80, 80, 120, 170]) {
      // Also at once, before the shoulders have had time.
      for (const { shoulders } of [settle(yawed(angle)), sitUnder(yawed(angle), BEST_SEAT, NECK, 0, 1 / 60)]) {
        expect(Math.abs(angle - shoulders / DEGREES)).toBeLessThanOrEqual(50.001);
      }
    }
  });

  it('bends the back when the neck is not enough, and then stops', () => {
    const [little, much, most] = [-20, -65, -120].map((angle) => sitUnder(pitched(angle), BEST_SEAT, NECK, 0, 1 / 60));
    expect(bend(little.body, rest)).toBeLessThan(8);
    expect(bend(much.body, rest)).toBeGreaterThan(18);
    expect(bend(much.head, pitched(-65))).toBeCloseTo(0, 1);
    expect(bend(most.body, rest)).toBeCloseTo(30, 1);
    expect(bend(most.head, most.body)).toBeCloseTo(55, 1);
  });

  it('leans over with them, to the same side', () => {
    const over = { ...rest, at: plus(rest.at, { x: 0.2, y: 0, z: 0 }) };
    expect(turned(UP, sitUnder(over, BEST_SEAT, NECK, 0, 1 / 60).body.turn).x).toBeGreaterThan(0.2);
  });

  it('reaches the seat when they lean over or sit up', () => {
    for (const move of [{ x: 0.2, y: -0.05, z: 0 }, { x: 0, y: 0.08, z: -0.1 }]) {
      const { body, stretch } = sitUnder({ ...rest, at: plus(rest.at, move) }, BEST_SEAT, NECK, 0, 1 / 60);
      expect(plus(body.at, turned({ x: 0, y: -0.54 * stretch, z: 0 }, body.turn)).y).toBeCloseTo(rest.at.y - 0.54, 1);
    }
  });

  it('keeps the head on the neck', () => {
    for (const pose of [yawed(110), pitched(-60), pitched(70)]) {
      const { head, body, stretch } = settle(pose);
      const joint = plus(body.at, turned({ ...NECK, y: NECK.y * stretch }, body.turn));
      expect(apart(plus(head.at, turned(NECK, head.turn)), joint)).toBeCloseTo(0, 6);
    }
  });
});
