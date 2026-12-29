import { correlation } from './correlation';
import { depthRange } from './depth-range';
import type { DepthSpan } from './film/depth-span.types';
import { scaleBetween } from './scale-between';

/** Mean change of the relative depth map above which the shot is taken as a new one. */
const CUT_THRESHOLD = 0.16;
/** A map this similar in shape is the same shot, even if something near came in and shifted all the values. */
const SAME_SHOT_CORRELATION = 0.8;
/** Mean change of the picture, in the units the model sees, below which it can't be a new shot, whatever the depth says. */
const PICTURE_THRESHOLD = 0.25;
/** Above this it is a new shot, even if its depth happens to look like that of the one before. */
const NEW_PICTURE = 0.5;
/** Between both, when only the depth can tell. */
const UNCLEAR = 0.4;
const RANGE_WEIGHT = 0.15;
/** What a new map counts against the ones before it: lower is steadier, higher follows movement better. */
const NEW_WEIGHT = 0.6;

/**
 * Turns raw model output into 0-255 maps (255 is nearest), starting afresh on every cut. Maps shown at once are made steady
 * with the ones before. Those made ahead come as they are, with their span, for whoever knows the whole shot.
 */
export class TemporalDepth {
  cuts = 0;
  private previous: Float32Array | null = null;
  /** What the AI answered last, already in the scale of its shot. */
  private answer: Float32Array | null = null;
  private range: DepthSpan = { min: 0, max: 0 };

  constructor(private readonly isAhead = false) {}

  /** What 0 and 255 stand for in the last map. */
  get span(): DepthSpan {
    return this.range;
  }

  /**
   * `pictureChange` tells how different the frame is from the one before. Without it, only the depth decides.
   * `startsShot` is for who knows already. Otherwise a picture with nothing in common, in infinity, is a cut.
   */
  push(raw: Float32Array, pictureChange = UNCLEAR, startsShot?: boolean): Uint8Array<ArrayBuffer> {
    const range = depthRange(raw);
    const previous = this.previous?.length === raw.length ? this.previous : null;
    const current = this.relative(raw, range);
    const looksCut = (): boolean => pictureChange > NEW_PICTURE || (pictureChange > PICTURE_THRESHOLD && previous !== null && this.isOtherShape(previous, current));
    const isCut = previous !== null && (startsShot ?? (pictureChange === Infinity || looksCut()));
    if (isCut) this.cuts++;

    let result = current;
    let answer = raw;
    if (previous && this.answer && !isCut) {
      // The AI answers each time in a scale of its own.
      const scale = scaleBetween(this.answer, raw);
      answer = raw.map((value) => value * scale);
      const own = { min: range.min * scale, max: range.max * scale };
      if (this.isAhead) {
        this.range = own;
      } else {
        this.range = { min: this.range.min + (own.min - this.range.min) * RANGE_WEIGHT, max: this.range.max + (own.max - this.range.max) * RANGE_WEIGHT };
        result = this.relative(answer, this.range);
        for (let i = 0; i < result.length; i++) result[i] = previous[i] + (result[i] - previous[i]) * NEW_WEIGHT;
      }
    } else {
      this.range = range;
    }
    this.previous = result;
    this.answer = answer;

    const map = new Uint8Array(result.length);
    for (let i = 0; i < map.length; i++) map[i] = Math.round(result[i] * 255);
    return map;
  }

  private relative(raw: Float32Array, { min, max }: { min: number; max: number }): Float32Array {
    const out = new Float32Array(raw.length);
    if (max <= min) return out.fill(0.5);
    const scale = 1 / (max - min);
    for (let i = 0; i < raw.length; i++) out[i] = Math.min(1, Math.max(0, (raw[i] - min) * scale));
    return out;
  }

  private isOtherShape(previous: Float32Array, current: Float32Array): boolean {
    return this.difference(previous, current) > CUT_THRESHOLD && correlation(previous, current) < SAME_SHOT_CORRELATION;
  }

  private difference(a: Float32Array, b: Float32Array): number {
    let sum = 0;
    for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
    return sum / a.length;
  }
}
