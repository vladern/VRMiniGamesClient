import { describe, expect, it } from 'vitest';
import { lineClearEffect } from './line-clear-effect';

describe('lineClearEffect', () => {
  it('flashes the cleared row and throws ten shards from it', () => {
    const fx = lineClearEffect([15]);
    expect(fx.rowYs).toEqual([-1.875]);
    expect(fx.shards).toHaveLength(10);
    expect(fx.shards[0]).toEqual({
      startPos: '-1.375 -1.875 0.14',
      endPos: '1.100 -1.875 0.350',
      endRot: '180 240 360',
      color: '#00f5d4',
    });
    expect(fx.banner).toEqual({ y: -1.875, label: 'LINE CLEAR!', color: '#00f5d4' });
  });

  it('limits the shards and names a triple', () => {
    const fx = lineClearEffect([13, 14, 15]);
    expect(fx.shards).toHaveLength(24);
    expect(fx.banner).toMatchObject({ label: 'TRIPLE x3!!', color: '#ffb703' });
  });
});
