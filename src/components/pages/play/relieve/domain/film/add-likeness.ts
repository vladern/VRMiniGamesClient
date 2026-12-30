import type { Bars, GreyPicture } from './bars.types';
import { halvesLikeness } from './halves-likeness';
import type { Likeness } from './likeness.types';
import { shrinkGrey } from './shrink-grey';

/** Enough to compare the halves, and quick. */
const [WIDTH, HEIGHT] = [192, 108];

/** Compares the halves of one more moment. The bars are left out, as they would make any halves look alike. False if there was too little to compare. */
export function addLikeness({ across, down }: Likeness, picture: GreyPicture, bars: Bars): boolean {
  const small = shrinkGrey(picture, bars, WIDTH, HEIGHT);
  const sides = halvesLikeness(small, 'across');
  const levels = halvesLikeness(small, 'down');
  if (sides !== null) across.push(sides);
  if (levels !== null) down.push(levels);
  return sides !== null || levels !== null;
}
