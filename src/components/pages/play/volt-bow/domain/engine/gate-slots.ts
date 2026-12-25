import { RAIDERS } from '../volt-bow.constants';
import type { Raider } from '../volt-bow.types';

/** Places side by side along the doors, in meters from their middle: this many raiders hit them at once. */
export const SLOTS = [0, -0.82, 0.82, -1.64, 1.64] as const;
/** A raider looks for its place this far from the doors. */
const CHOOSE_AT_M = 6;
/** How soon it moves over to it, for each meter that it walks. */
const PULL = 0.9;

/** The free place closest to where a raider comes from. Null when it is still far, or has to wait behind the others. */
export function chooseSlot({ kind, lane }: Raider, metersLeft: number, raiders: readonly Raider[]): number | null {
  // Those with a cannon never reach the doors.
  if (metersLeft > CHOOSE_AT_M || RAIDERS[kind].cannon) return null;
  const free = SLOTS.map((_, i) => i).filter((i) => !raiders.some(({ slot }) => slot === i));
  return free.sort((a, b) => Math.abs(SLOTS[a] - lane) - Math.abs(SLOTS[b] - lane))[0] ?? null;
}

/** The lane of a raider after `step` meters more: it goes over to its place little by little, and gets there before the doors do. */
export function laneTowards({ lane, slot }: Raider, step: number, metersLeft: number): number {
  if (slot === null || step <= 0) return lane;
  const share = Math.max(1 - Math.exp(-PULL * step), step / metersLeft);
  return lane + (SLOTS[slot] - lane) * share;
}
