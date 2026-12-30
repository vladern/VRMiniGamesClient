import type { Bars } from './bars.types';
import type { FrameLayout, ViewPart } from './frame-layout.types';
import { NO_BARS } from './no-bars';

/** The part of the frame each eye should see, without its bars: left, right. */
export function viewParts(layout: FrameLayout, bars: Bars = NO_BARS): [ViewPart, ViewPart] {
  const [left, right] = wholeViews(layout);
  return [inside(left, bars), inside(right, bars)];
}

function wholeViews(layout: FrameLayout): [ViewPart, ViewPart] {
  if (layout === 'side-by-side') return [{ width: 0.5, height: 1, x: 0, y: 0 }, { width: 0.5, height: 1, x: 0.5, y: 0 }];
  if (layout === 'over-under') return [{ width: 1, height: 0.5, x: 0, y: 0.5 }, { width: 1, height: 0.5, x: 0, y: 0 }];
  const whole = { width: 1, height: 1, x: 0, y: 0 };
  return [whole, whole];
}

const inside = ({ width, height, x, y }: ViewPart, { across, down }: Bars): ViewPart => ({
  width: width * (1 - 2 * across),
  height: height * (1 - 2 * down),
  x: x + width * across,
  y: y + height * down,
});
