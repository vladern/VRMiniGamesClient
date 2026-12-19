import { describe, expect, it } from 'vitest';
import { IDLE_HUM, PULSE_EVERY_S, PULSE_MS } from './pocket-ace-haptics.constants';
import { ShipHaptics } from './ship-haptics';
import type { HapticPulse } from './ship-haptics.types';

const DT = 1 / 72;

/** Pulses of a flight of `seconds` at `speed` metres per second. */
function fly(haptics: ShipHaptics, seconds: number, speed: number, isFlying = true): HapticPulse[] {
  const pulses: HapticPulse[] = [];
  for (let i = 0; i < seconds / DT; i++) {
    const pulse = haptics.next({ x: i * DT * speed, y: 1, z: 0 }, isFlying, DT);
    if (pulse) pulses.push(pulse);
  }
  return pulses;
}
const mean = (pulses: HapticPulse[]) => pulses.reduce((sum, { intensity }) => sum + intensity, 0) / pulses.length;

describe('ShipHaptics', () => {
  it('hums softly and without gaps while the ship is still', () => {
    const pulses = fly(new ShipHaptics(), 2, 0);
    expect(mean(pulses)).toBeCloseTo(IDLE_HUM, 1);
    expect(PULSE_MS / 1000).toBeGreaterThan(PULSE_EVERY_S + DT);
    expect(pulses.length * PULSE_MS).toBeGreaterThan(2000);
  });

  it('pushes harder the faster the ship moves', () => {
    const [still, slow, fast] = [0, 0.4, 1.2].map((speed) => mean(fly(new ShipHaptics(), 1, speed)));
    expect(slow).toBeGreaterThan(still * 1.5);
    expect(fast).toBeGreaterThan(slow * 1.5);
  });

  it('kicks when the ship starts to move', () => {
    const [start, cruise] = [fly(new ShipHaptics(), 0.1, 1), fly(new ShipHaptics(), 2, 1).slice(-20)];
    expect(Math.max(...start.map(({ intensity }) => intensity))).toBeGreaterThan(mean(cruise));
  });

  it('is off in the menus and in a pause', () => {
    expect(fly(new ShipHaptics(), 1, 1, false)).toEqual([]);
  });

  it('lets a hit be felt over the engines, even when the run has just ended', () => {
    const haptics = new ShipHaptics();
    haptics.hit('ship-hit');
    haptics.hit('graze');
    expect(haptics.next({ x: 0, y: 1, z: 0 }, false, DT)?.intensity).toBe(1);
  });
});
