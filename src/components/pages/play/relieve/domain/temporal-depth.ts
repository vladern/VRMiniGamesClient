import { correlation } from './correlation';
import { depthRange } from './depth-range';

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
const RANGE_WEIGHT = 0.25;

/** Turns raw model output into steady 0-255 maps (255 is nearest), starting afresh on every cut. */
export class TemporalDepth {
  cuts = 0;
  private previous: Float32Array | null = null;
  private range = { min: 0, max: 0 };

  /** `newWeight` is that of the newest map: lower is steadier, higher follows movement better. */
  constructor(private readonly newWeight = 0.6) {}

  /**
   * `pictureChange` tells how different the frame is from the one before. Without it, only the depth decides.
   * `seen` holds the depth of what isn't a black bar: the AI takes bars for something near, and that flattened the rest.
   */
  push(raw: Float32Array, pictureChange = UNCLEAR, seen = raw): Uint8Array<ArrayBuffer> {
    const range = depthRange(seen);
    const previous = this.previous?.length === raw.length ? this.previous : null;
    const current = this.relative(raw, range);
    const isCut = previous !== null && (pictureChange > NEW_PICTURE || (pictureChange > PICTURE_THRESHOLD && this.isOtherShape(previous, current)));
    if (isCut) this.cuts++;

    let result = current;
    if (previous && !isCut) {
      this.range = {
        min: this.range.min + (range.min - this.range.min) * RANGE_WEIGHT,
        max: this.range.max + (range.max - this.range.max) * RANGE_WEIGHT,
      };
      result = this.relative(raw, this.range);
      for (let i = 0; i < result.length; i++) result[i] = previous[i] + (result[i] - previous[i]) * this.newWeight;
    } else {
      this.range = range;
    }
    this.previous = result;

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
