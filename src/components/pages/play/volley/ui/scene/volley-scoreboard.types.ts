/**
 * Blocky seven-segment digits for the giant 3D scoreboard, in the spirit of the original arcade
 * screen. Segments: a top, b top-right, c bottom-right, d bottom, e bottom-left, f top-left, g middle.
 */

export type Segment = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g';

export interface SegmentBox {
  segment: Segment;
  x: number;
  y: number;
  width: number;
  height: number;
}
