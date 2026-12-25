import { BRIDGE_OPEN_S, GRAVITY } from '../volt-bow.constants';
import type { TrapId, Vec3 } from '../volt-bow.types';
import { BLOCK, DECK, YARD_Y } from '../yard.constants';
import type { Traps } from './traps.types';

/** The block lies on the yard for a while and then the crane takes it up again. */
const LIES_S = 1.6;
const UP_SPEED = 1.1;
const HANGS_M = BLOCK.hangsY - YARD_Y;
export const BLOCK_FALLS_S = Math.sqrt((2 * HANGS_M) / GRAVITY);

export const isBridgeOpen = ({ bridge }: Traps): boolean => bridge !== null && bridge < BRIDGE_OPEN_S;

/** Whether a point is on the part of the yard that a trap moves away, while it is in its place. */
export function isOnTrap(id: TrapId, { x, y, z }: Vec3): boolean {
  if (id === 'bridge') return z > DECK.from && z < DECK.to && Math.abs(x - DECK.x) < DECK.halfWidth && Math.abs(y - DECK.y) < 0.3;
  const half = BLOCK.size / 2;
  return Math.abs(x - BLOCK.x) < half && Math.abs(z - BLOCK.z) < half && y > BLOCK.hangsY && y < BLOCK.hangsY + BLOCK.high;
}

/** Height of the foot of the block. */
export function blockY({ block }: Traps): number {
  if (block === null) return BLOCK.hangsY;
  if (block < BLOCK_FALLS_S) return BLOCK.hangsY - (GRAVITY * block ** 2) / 2;
  return Math.min(BLOCK.hangsY, YARD_Y + Math.max(0, block - BLOCK_FALLS_S - LIES_S) * UP_SPEED);
}
