import { describe, expect, it } from 'vitest';
import { BRIDGE_OPEN_S } from '../volt-bow.constants';
import { BLOCK, YARD_Y } from '../yard.constants';
import { BLOCK_FALLS_S, blockY, isBridgeOpen } from './traps';

describe('traps', () => {
  it('drops the block, leaves it on the yard and takes it up again', () => {
    const y = (block: number | null): number => blockY({ bridge: null, block });
    expect(y(null)).toBe(BLOCK.hangsY);
    expect(y(BLOCK_FALLS_S / 2)).toBeLessThan(BLOCK.hangsY);
    expect(y(BLOCK_FALLS_S)).toBeCloseTo(YARD_Y);
    expect(y(30)).toBe(BLOCK.hangsY);
  });

  it('closes the bridge after a while', () => {
    const isOpen = (bridge: number | null): boolean => isBridgeOpen({ bridge, block: null });
    expect([isOpen(null), isOpen(0), isOpen(BRIDGE_OPEN_S + 0.1)]).toEqual([false, true, false]);
  });
});
