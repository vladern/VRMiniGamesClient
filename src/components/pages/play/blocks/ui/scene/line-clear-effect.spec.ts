import { describe, expect, it } from 'vitest';
import { lineClearEffect } from './line-clear-effect';

describe('lineClearEffect', () => {
  it('puts the banner on the cleared row', () => {
    expect(lineClearEffect([15]).banner).toEqual({ y: -1.875, label: 'LINE CLEAR!', color: '#00f5d4' });
  });

  it('names a triple and centers it', () => {
    expect(lineClearEffect([13, 14, 15]).banner).toEqual({ y: -1.625, label: 'TRIPLE x3!!', color: '#ffb703' });
  });
});
