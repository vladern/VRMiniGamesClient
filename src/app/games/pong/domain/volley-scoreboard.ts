/**
 * Blocky seven-segment digits for the giant 3D scoreboard, in the spirit of the original arcade
 * screen. Segments: a top, b top-right, c bottom-right, d bottom, e bottom-left, f top-left, g middle.
 */

export type Segment = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g';

export const SEGMENTS: readonly Segment[] = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];

const DIGIT_SEGMENTS: Record<number, readonly Segment[]> = {
  0: ['a', 'b', 'c', 'd', 'e', 'f'],
  1: ['b', 'c'],
  2: ['a', 'b', 'g', 'e', 'd'],
  3: ['a', 'b', 'g', 'c', 'd'],
  4: ['f', 'g', 'b', 'c'],
  5: ['a', 'f', 'g', 'c', 'd'],
  6: ['a', 'f', 'g', 'e', 'c', 'd'],
  7: ['a', 'b', 'c'],
  8: ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
  9: ['a', 'b', 'c', 'd', 'f', 'g'],
};

/** Lit segments of a digit 0-9; other values light nothing. */
export function segmentsForDigit(digit: number): readonly Segment[] {
  return DIGIT_SEGMENTS[digit] ?? [];
}

export interface SegmentBox {
  segment: Segment;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Box layout of one digit, centered at the origin: `w` wide, `h` tall, bars `t` thick.
 * Horizontal bars span the full width, like the chunky original digits.
 */
export function digitSegmentBoxes(w: number, h: number, t: number): SegmentBox[] {
  const halfW = w / 2;
  const halfH = h / 2;
  const vertH = halfH;
  return [
    { segment: 'a', x: 0, y: halfH - t / 2, width: w, height: t },
    { segment: 'b', x: halfW - t / 2, y: halfH / 2, width: t, height: vertH },
    { segment: 'c', x: halfW - t / 2, y: -halfH / 2, width: t, height: vertH },
    { segment: 'd', x: 0, y: -halfH + t / 2, width: w, height: t },
    { segment: 'e', x: -halfW + t / 2, y: -halfH / 2, width: t, height: vertH },
    { segment: 'f', x: -halfW + t / 2, y: halfH / 2, width: t, height: vertH },
    { segment: 'g', x: 0, y: 0, width: w, height: t },
  ];
}

/** Tens and units of a score, clamped to 0-99; the tens digit is null below 10. */
export function scoreDigits(score: number): { tens: number | null; units: number } {
  const s = Math.max(0, Math.min(99, Math.floor(score)));
  return { tens: s >= 10 ? Math.floor(s / 10) : null, units: s % 10 };
}
