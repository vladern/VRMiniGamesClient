import type { Thrown } from './blast.types';

/** Air slows what flies; bigger stops sooner. */
const DRAG = 2.6;

/** Where a thrown piece is after `ageS` seconds: fast at first, slowed by the air and pulled down by `gravity`. */
export function throwPath({ from, speed }: Thrown, ageS: number, gravity: number): [number, number, number] {
  const reach = (1 - Math.exp(-DRAG * ageS)) / DRAG;
  const fall = (gravity * ageS * ageS) / 2;
  return [from[0] + speed[0] * reach, from[1] + speed[1] * reach - fall, from[2] + speed[2] * reach];
}

/** Even directions over a sphere, so a few sparks still look like a full burst. */
export function burstDirection(i: number, count: number, turn: number): [number, number, number] {
  const y = 1 - (2 * (i + 0.5)) / count;
  const r = Math.sqrt(1 - y * y);
  const a = i * 2.39996 + turn;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
}
