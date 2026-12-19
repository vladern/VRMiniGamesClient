import type { Segment, SegmentBox } from './volley-scoreboard.types';
import { DIGIT_SEGMENTS } from './volley-scoreboard.constants';

/** Lit segments of a digit 0-9; other values light nothing. */
export function segmentsForDigit(digit: number): readonly Segment[] {
  return DIGIT_SEGMENTS[digit] ?? [];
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
