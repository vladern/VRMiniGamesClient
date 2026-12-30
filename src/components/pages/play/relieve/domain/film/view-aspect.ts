import type { Bars } from './bars.types';
import type { FrameLayout } from './frame-layout.types';
import { NO_BARS } from './no-bars';

/** Wider than this, or taller, the frame holds both views whole; otherwise they are squeezed to half. */
const WHOLE_VIEWS = { across: 2.6, down: 1.2 };
/** Without its bars, even a squeezed film may be nearly that wide. */
const WHOLE_WITHOUT_BARS = 3;

/** Proportions of the picture as it has to be seen, without its bars and whatever way the file packs it. */
export function viewAspect(layout: FrameLayout, width: number, height: number, { across, down }: Bars = NO_BARS): number {
  const aspect = (width * (1 - 2 * across)) / (height * (1 - 2 * down));
  if (layout === 'side-by-side') return width / height >= WHOLE_VIEWS.across || aspect >= WHOLE_WITHOUT_BARS ? aspect / 2 : aspect;
  if (layout === 'over-under') return aspect <= WHOLE_VIEWS.down ? aspect * 2 : aspect;
  return aspect;
}
