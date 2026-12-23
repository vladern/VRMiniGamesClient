import { BRIDGE_OPEN_S, GRAVITY } from '../volt-bow.constants';
import { BLOCK, YARD_Y } from '../yard.constants';
import type { Traps } from './traps.types';

/** The block lies on the yard for a while and then the crane takes it up again. */
const LIES_S = 1.6;
const UP_SPEED = 1.1;
const HANGS_M = BLOCK.hangsY - YARD_Y;
export const BLOCK_FALLS_S = Math.sqrt((2 * HANGS_M) / GRAVITY);

export const isBridgeOpen = ({ bridge }: Traps): boolean => bridge !== null && bridge < BRIDGE_OPEN_S;

/** Height of the foot of the block. */
export function blockY({ block }: Traps): number {
  if (block === null) return BLOCK.hangsY;
  if (block < BLOCK_FALLS_S) return BLOCK.hangsY - (GRAVITY * block ** 2) / 2;
  return Math.min(BLOCK.hangsY, YARD_Y + Math.max(0, block - BLOCK_FALLS_S - LIES_S) * UP_SPEED);
}
