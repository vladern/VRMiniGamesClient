import { correlation } from '../correlation';
import { addLikeness } from './add-likeness';
import type { Bars, GreyPicture } from './bars.types';
import { detectLayout } from './detect-layout';
import type { FrameLayout } from './frame-layout.types';
import type { Likeness } from './likeness.types';

/** Different pictures to look at before deciding, and how many of the last ones count: a film may start with titles. */
const PICTURES = { least: 5, last: 8 };
/** After this many, it is a normal film. */
const ENOUGH = 60;
/** A picture this much like the last one is still the same shot, and says nothing new. */
const SAME = 0.9;

/** Tells whether a film is 3D already from its pictures, as they come. */
export class LayoutGuesser {
  private last: Float32Array | null = null;
  private seen = 0;
  private readonly likeness: Likeness = { across: [], down: [] };

  /** The answer, or null while there isn't one. */
  look(picture: GreyPicture, bars: Bars): FrameLayout | null {
    const values = Float32Array.from(picture.grey);
    if (this.last && correlation(this.last, values) > SAME) return null;
    if (!addLikeness(this.likeness, picture, bars)) return null;
    this.last = values;
    this.seen++;
    const [across, down] = [this.likeness.across, this.likeness.down].map((all) => {
      if (all.length > PICTURES.last) all.shift();
      return all.length < PICTURES.least ? [] : all;
    });
    const layout = detectLayout({ name: '', width: 1, height: 1, likeness: { across, down } });
    return layout !== 'mono' || this.seen >= ENOUGH ? layout : null;
  }
}
