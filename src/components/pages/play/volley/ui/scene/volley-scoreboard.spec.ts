import { describe, expect, it } from 'vitest';
import { digitSegmentBoxes, scoreDigits, segmentsForDigit } from './volley-scoreboard';
import { SEGMENTS } from './volley-scoreboard.constants';

describe('volley scoreboard digits', () => {
  it('lights the classic seven-segment patterns', () => {
    expect(segmentsForDigit(8)).toHaveLength(7);
    expect(segmentsForDigit(1)).toEqual(['b', 'c']);
    expect(segmentsForDigit(7)).toEqual(['a', 'b', 'c']);
    expect([...segmentsForDigit(0)].sort()).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(segmentsForDigit(12)).toEqual([]);
  });

  it('lays out one box per segment inside the digit bounds', () => {
    const boxes = digitSegmentBoxes(1, 2, 0.2);
    expect(boxes.map((b) => b.segment)).toEqual([...SEGMENTS]);
    for (const b of boxes) {
      expect(Math.abs(b.x) + b.width / 2).toBeLessThanOrEqual(0.5 + 1e-9);
      expect(Math.abs(b.y) + b.height / 2).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it('splits scores into tens and units', () => {
    expect(scoreDigits(7)).toEqual({ tens: null, units: 7 });
    expect(scoreDigits(11)).toEqual({ tens: 1, units: 1 });
    expect(scoreDigits(-3)).toEqual({ tens: null, units: 0 });
    expect(scoreDigits(150)).toEqual({ tens: 9, units: 9 });
  });
});
