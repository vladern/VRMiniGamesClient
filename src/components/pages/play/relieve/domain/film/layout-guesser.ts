import { correlation } from '../correlation';
import { addLikeness } from './add-likeness';
import type { Bars, GreyPicture } from './bars.types';
import { detectLayout } from './detect-layout';
import type { FrameLayout } from './frame-layout.types';
import type { Likeness } from './likeness.types';

/** Different pictures to look at before deciding. */
const PICTURES = 8;
/** A picture this much like the last one is still the same shot, and says nothing new. */
const SAME = 0.9;

/** Tells whether a film is 3D already from its pictures, as they come. */
export class LayoutGuesser {
  private last: Float32Array | null = null;
  private readonly likeness: Likeness = { across: [], down: [] };

  /** The answer, or null while there isn't one. */
  look(picture: GreyPicture, bars: Bars): FrameLayout | null {
    const values = Float32Array.from(picture.grey);
    if (this.last && correlation(this.last, values) > SAME) return null;
    if (!addLikeness(this.likeness, picture, bars)) return null;
    this.last = values;
    return this.likeness.across.length < PICTURES ? null : detectLayout({ name: '', width: 1, height: 1, likeness: this.likeness });
  }
}
