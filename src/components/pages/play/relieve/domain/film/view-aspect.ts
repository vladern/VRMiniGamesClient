import type { FrameLayout } from './frame-layout.types';

/** Wider than this, or taller, the frame holds both views whole; otherwise they are squeezed to half. */
const WHOLE_VIEWS = { across: 2.6, down: 1.2 };

/** Proportions of the picture as it has to be seen, whatever way the file packs it. */
export function viewAspect(layout: FrameLayout, width: number, height: number): number {
  const aspect = width / height;
  if (layout === 'side-by-side') return aspect >= WHOLE_VIEWS.across ? aspect / 2 : aspect;
  if (layout === 'over-under') return aspect <= WHOLE_VIEWS.down ? aspect * 2 : aspect;
  return aspect;
}
