import { describe, expect, it } from 'vitest';
import { droneMotion, easeOutBack, popScale } from './ablast-motion';
import type { DroneMotionInput } from './ablast-motion.types';

const base: DroneMotionInput = {
  id: 3,
  timeS: 12.3,
  spawnAgeS: 5,
  vx: 0,
  vy: 0,
  hitFlash: 0,
  isCharging: false,
  reducedMotion: false,
};

describe('ablast motion', () => {
  it('easeOutBack starts at 0, ends at 1 and overshoots in between', () => {
    expect(easeOutBack(0)).toBeCloseTo(0, 6);
    expect(easeOutBack(1)).toBeCloseTo(1, 6);
    expect(Math.max(...[0.6, 0.7, 0.8].map(easeOutBack))).toBeGreaterThan(1);
    expect(easeOutBack(-2)).toBeCloseTo(0, 6);
  });

  it('pops drones in from zero scale on spawn', () => {
    expect(droneMotion({ ...base, spawnAgeS: 0 }).scale).toBeCloseTo(0, 6);
    expect(droneMotion({ ...base, spawnAgeS: 5 }).scale).toBeCloseTo(1, 6);
  });

  it('banks against horizontal velocity and clamps the angle', () => {
    const left = droneMotion({ ...base, vx: -1 });
    const right = droneMotion({ ...base, vx: 1 });
    expect(left.rollDeg).toBeGreaterThan(right.rollDeg);
    expect(Math.abs(droneMotion({ ...base, vx: 50 }).rollDeg)).toBeLessThanOrEqual(32);
    expect(Math.abs(droneMotion({ ...base, vy: 50 }).pitchDeg)).toBeLessThanOrEqual(15);
  });

  it('kicks the drone when hit and stays still under reduced motion', () => {
    const hit = droneMotion({ ...base, hitFlash: 0.15 });
    expect(hit.scale).toBeGreaterThan(1.05);
    const calm = droneMotion({ ...base, vx: 3, hitFlash: 0.15, reducedMotion: true });
    expect(calm).toMatchObject({ bobY: 0, shakeX: 0, rollDeg: 0, pitchDeg: 0 });
  });

  it('flares the thrusters while charging', () => {
    const idle = droneMotion({ ...base, reducedMotion: true });
    const charging = droneMotion({ ...base, reducedMotion: true, isCharging: true });
    expect(charging.flameScale).toBeGreaterThan(idle.flameScale);
  });

  it('pops a changed value briefly, never under reduced motion', () => {
    expect(popScale(0, false)).toBeCloseTo(1.18, 6);
    expect(popScale(0.3, false)).toBe(1);
    expect(popScale(-1, false)).toBe(1);
    expect(popScale(0, true)).toBe(1);
  });
});
