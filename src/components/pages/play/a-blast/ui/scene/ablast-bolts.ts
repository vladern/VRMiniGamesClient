import { weaponSpec } from '../../domain/ablast-weapons';

/** Default pulse bolts glow in laser cyan; the other weapons, in their own color. */
export function boltGlow(color: string): string {
  return color === weaponSpec('pulse').color ? '#38e8ff' : color;
}

/** Solid core and glow around it, in meters. Bolts that go through enemies are twice as long. */
export function boltSize(pierces: boolean): Record<'core' | 'glow', { radius: number; length: number }> {
  return pierces
    ? { core: { radius: 0.05, length: 1.8 }, glow: { radius: 0.16, length: 2 } }
    : { core: { radius: 0.03, length: 0.9 }, glow: { radius: 0.1, length: 1.05 } };
}

/** A-Frame rotation that points +Z along the velocity. */
export function flightRotation({ vx, vy, vz }: { vx: number; vy: number; vz: number }): string {
  const horizontal = Math.hypot(vx, vz) || 1e-6;
  const yawDeg = (Math.atan2(vx, vz) * 180) / Math.PI;
  const pitchDeg = (-Math.atan2(vy, horizontal) * 180) / Math.PI;
  return `${pitchDeg.toFixed(1)} ${yawDeg.toFixed(1)} 0`;
}
