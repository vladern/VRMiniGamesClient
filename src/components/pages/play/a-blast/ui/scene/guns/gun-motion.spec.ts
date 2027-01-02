import { describe, expect, it } from 'vitest';
import { GunMotion } from './gun-motion';

const run = (motion: GunMotion, seconds: number): void => {
  for (let t = 0; t < seconds - 1e-9; t += 0.01) motion.step(0.01);
};

describe('GunMotion', () => {
  it('starts at rest', () => {
    const pose = new GunMotion().pose();
    for (const value of Object.values(pose)) expect(value).toBeCloseTo(0, 5);
  });

  it('pulls the trigger and throws the slide back with a shot, and both return', () => {
    const motion = new GunMotion();
    motion.fire();
    run(motion, 0.02);
    expect(motion.pose().slide).toBeGreaterThan(0.9);
    expect(motion.pose().trigger).toBeGreaterThan(0.6);
    run(motion, 0.6);
    expect(motion.pose().slide).toBe(0);
    expect(motion.pose().trigger).toBeLessThan(0.01);
  });

  it('brings the slide back before the next shot of a held trigger', () => {
    for (const [weapon, cooldown] of [['pulse', 0.16], ['spread', 0.3], ['rapid', 0.08], ['rail', 0.5]] as const) {
      const motion = new GunMotion();
      motion.equip(weapon);
      motion.fire();
      run(motion, cooldown);
      expect(motion.pose().slide, weapon).toBeLessThan(0.05);
    }
  });

  it('follows the finger of the player without a shot', () => {
    const motion = new GunMotion();
    motion.hold(1);
    run(motion, 0.3);
    expect(motion.pose().trigger).toBeGreaterThan(0.5);
    expect(motion.pose().slide).toBe(0);
  });

  it('twirls once when the weapon changes, with the fingers open, and ends closed where it began', () => {
    const motion = new GunMotion();
    motion.equip('rail');
    run(motion, 0.2);
    expect(motion.pose().twirlRad).toBeGreaterThan(1);
    expect(motion.pose().release).toBeGreaterThan(0.9);
    run(motion, 0.4);
    expect(motion.pose().twirlRad).toBe(0);
    expect(motion.pose().release).toBe(0);
  });

  it('does not twirl for the same weapon, nor for people who prefer less motion', () => {
    const motion = new GunMotion();
    motion.equip('pulse');
    run(motion, 0.1);
    expect(motion.pose().twirlRad).toBe(0);
    motion.equip('rail', true);
    run(motion, 0.1);
    expect(motion.pose().twirlRad).toBe(0);
  });

  it('puts the gun back in place at once when it fires in the middle of a twirl', () => {
    const motion = new GunMotion();
    motion.equip('spread');
    run(motion, 0.15);
    motion.fire();
    expect(motion.pose().twirlRad).toBe(0);
    expect(motion.pose().release).toBe(0);
  });

  it('turns the drum of the spread gun one chamber for each shot', () => {
    const motion = new GunMotion();
    motion.equip('spread');
    motion.fire();
    run(motion, 0.6);
    motion.fire();
    run(motion, 0.6);
    expect(motion.pose().drumRad).toBeCloseTo((2 * Math.PI) / 3, 2);
  });

  it('spins the barrels of the rapid gun, which slow down on their own', () => {
    const motion = new GunMotion();
    motion.equip('rapid');
    motion.fire();
    const turnIn = (seconds: number): number => {
      const before = motion.pose().spinRad;
      run(motion, seconds);
      return (motion.pose().spinRad - before + 2 * Math.PI) % (2 * Math.PI);
    };
    const first = turnIn(0.05);
    run(motion, 2);
    expect(first).toBeGreaterThan(1);
    expect(turnIn(0.05)).toBeLessThan(first / 5);
  });

  it('changes the gun for the deflector, opening the fingers on the way, and a shot brings the gun back at once', () => {
    const motion = new GunMotion();
    motion.deflect(true);
    run(motion, 0.07);
    expect(motion.pose().release).toBeGreaterThan(0.9);
    run(motion, 0.2);
    expect(motion.pose()).toMatchObject({ shield: 1, release: 0 });
    motion.deflect(false);
    motion.fire();
    expect(motion.pose().shield).toBe(0);
  });
});
