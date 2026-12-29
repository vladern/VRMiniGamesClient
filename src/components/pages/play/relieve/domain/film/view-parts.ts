import type { FrameLayout, ViewPart } from './frame-layout.types';

/** The part of the frame each eye should see: left, right. */
export function viewParts(layout: FrameLayout): [ViewPart, ViewPart] {
  if (layout === 'side-by-side') return [{ width: 0.5, height: 1, x: 0, y: 0 }, { width: 0.5, height: 1, x: 0.5, y: 0 }];
  if (layout === 'over-under') return [{ width: 1, height: 0.5, x: 0, y: 0.5 }, { width: 1, height: 0.5, x: 0, y: 0 }];
  const whole = { width: 1, height: 1, x: 0, y: 0 };
  return [whole, whole];
}
