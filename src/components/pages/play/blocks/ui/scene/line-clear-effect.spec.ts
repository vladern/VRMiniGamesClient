import { describe, expect, it } from 'vitest';
import { lineClearEffect } from './line-clear-effect';

describe('lineClearEffect', () => {
  it('flashes the cleared row and throws ten shards from it', () => {
    const fx = lineClearEffect([19]);
    expect(fx.rowYs).toEqual([-2.09]);
    expect(fx.shards).toHaveLength(10);
    expect(fx.shards[0]).toEqual({
      startPos: '-0.990 -2.09 0.14',
      endPos: '1.100 -2.090 0.350',
      endRot: '180 240 360',
      color: '#00f5d4',
    });
    expect(fx.banner).toEqual({ y: -2.09, label: 'LINE CLEAR!', color: '#00f5d4' });
  });

  it('limits the shards and names a quad', () => {
    const fx = lineClearEffect([16, 17, 18, 19]);
    expect(fx.shards).toHaveLength(24);
    expect(fx.banner).toMatchObject({ label: 'QUAD x4!!', color: '#9b5de5' });
  });
});
