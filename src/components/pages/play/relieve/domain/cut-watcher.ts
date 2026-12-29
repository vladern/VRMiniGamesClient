import { correlation } from './correlation';
import { withoutLight } from './without-light';

/** Below this likeness between two frames in a row it may be a new shot. */
const LIKENESS = 0.75;
/** A fast shot changes a lot all the time, and a cut only once: it has to stand out this many times over the usual change. */
const STANDS_OUT = 1.6;
const USUAL_WEIGHT = 0.2;
/** With less contrast than this, out of 255, the picture is black or of one colour and there is nothing in it to compare. */
const BLANK = 3;

/**
 * Tells the first frame of each shot, out of tiny copies of the film's frames. What is compared is how the picture is
 * laid out and not its light, so a flash isn't a cut. A blank stretch, as between two fades, is a shot of its own, because
 * the depth the AI makes up for it would spoil that of its neighbours.
 */
export class CutWatcher {
  private previous: Float32Array | null = null;
  private usual = 0;
  private wasCut = false;
  private wasBlank = false;

  /** `picture` holds four bytes per pixel, the last one unused. */
  look(picture: Uint8Array): boolean {
    const layout = withoutLight(picture);
    const { previous } = this;
    this.previous = layout;
    const isBlank = Math.sqrt(layout.reduce((sum, value) => sum + value * value, 0) / layout.length) < BLANK;
    const { wasBlank } = this;
    this.wasBlank = isBlank;
    if (!previous) return false;
    if (isBlank || wasBlank) {
      this.usual = 0;
      this.wasCut = isBlank !== wasBlank;
      return this.wasCut;
    }
    const change = 1 - correlation(previous, layout);
    const isHigh = change > 1 - LIKENESS && change > this.usual * STANDS_OUT;
    const isCut = isHigh && !this.wasCut;
    // Two in a row aren't two cuts but a shot that moves this much.
    if (isHigh && this.wasCut) this.usual = change;
    if (!isHigh) this.usual += (change - this.usual) * USUAL_WEIGHT;
    this.wasCut = isCut;
    return isCut;
  }

  forget(): void {
    this.previous = null;
    this.usual = 0;
    this.wasCut = false;
    this.wasBlank = false;
  }
}
