import { describe, expect, it } from 'vitest';
import { padDirections } from './pad-directions';

describe('padDirections', () => {
  it('presses nothing in the middle', () => {
    expect(padDirections(0.05, -0.05, true)).toEqual([]);
  });

  it('presses the closest arm', () => {
    expect(padDirections(-0.8, 0.3, false)).toEqual(['left']);
    expect(padDirections(0.2, 0.7, false)).toEqual(['down']);
  });

  it('presses two arms at once where the game flies in diagonal', () => {
    expect(padDirections(0.6, -0.6, true)).toEqual(['right', 'up']);
    expect(padDirections(0.9, -0.1, true)).toEqual(['right']);
  });
});
