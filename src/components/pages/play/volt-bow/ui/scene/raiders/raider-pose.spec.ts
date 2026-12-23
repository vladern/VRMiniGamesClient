import { describe, expect, it } from 'vitest';
import { newRaider } from '../../../domain/engine/raider-march';
import type { Raider } from '../../../domain/volt-bow.types';
import { LEGS } from './raider-legs.constants';
import { raiderPose } from './raider-pose';
import { newWalk } from './raider-walk';

const raider = (changes: Partial<Raider>): Raider => ({ ...newRaider(1, 'grunt', 'bridge', 0, 1), ...changes });
const poseOf = (changes: Partial<Raider>) => raiderPose(raider(changes), newWalk(raider(changes)));

describe('raiderPose', () => {
  it('puts the weight on the foot that stands', () => {
    const walk = newWalk(raider({}));
    walk.feet[0].air = 0.5;
    const { shift } = raiderPose(raider({}), walk);
    expect(shift.x).toBeLessThan(0);
  });

  it.each(['grunt', 'guard', 'brute'] as const)('bounces a %s: down over a foot, up when none touches the ground', (kind) => {
    const runner = raider({ kind });
    const heightAt = (phase: number): number => raiderPose(runner, { ...newWalk(runner), pace: 1, phase }).shift.y;
    const { low, bounce } = LEGS[kind];
    expect(heightAt(low)).toBeCloseTo(-bounce);
    expect(heightAt(low + 0.25)).toBeCloseTo(bounce);
    expect(heightAt(low + 0.5)).toBeCloseTo(-bounce);
  });

  it('stands still when it stops', () => {
    expect(poseOf({}).shift.y).toBeCloseTo(0);
    expect(poseOf({}).lean).toBeCloseTo(0);
  });

  it('pulls back before a blow and is ahead when it lands', () => {
    expect(poseOf({ kind: 'guard', isAttacking: true, blowS: 0.22 }).shift.z).toBeLessThan(-0.2);
    expect(poseOf({ kind: 'guard', isAttacking: true, blowS: 0 }).shift.z).toBeCloseTo(0.34);
  });

  it('hits with the ram on its back more than with the body', () => {
    const [back, ahead] = [0.22, 0].map((blowS) => poseOf({ isAttacking: true, blowS }));
    expect(back.ram).toBeLessThan(-0.15);
    expect(ahead.ram).toBeGreaterThan(0.25);
    expect(ahead.shift.z).toBeGreaterThan(0);
    expect(ahead.shift.z).toBeLessThan(ahead.ram);
  });

  it('keeps its eye on the player wherever it walks', () => {
    const aside = { pos: { x: -10, y: 0, z: 0 }, yaw: 0 };
    expect(poseOf({ ...aside, kind: 'guard' }).eyeTurn).toBeCloseTo(Math.PI / 2);
    expect(poseOf(aside).eyeTurn).toBeCloseTo(1);
  });

  it('leans back and flashes when an arrow hurts it', () => {
    expect(poseOf({ hurtS: 0 })).toMatchObject({ flash: 1 });
    expect(poseOf({ hurtS: 0 }).lean).toBeLessThan(0);
  });
});
