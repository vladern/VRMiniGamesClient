import type { FrameLayout, LayoutClues } from './frame-layout.types';
import { middle } from './middle';

const ACROSS = /(^|[^a-z])(h|half|f|full)?[-_. ]?sbs([^a-z]|$)|side[-_. ]?by[-_. ]?side/i;
const DOWN = /(^|[^a-z])(h|half|f|full)[-_. ]?(ou|tab)([^a-z]|$)|over[-_. ]?under|top[-_. ]?(and[-_. ]?)?bottom|3d[-_. ](ou|tab)([^a-z]|$)/i;
/** SBS alone is also the name of a TV channel. */
const CLEARLY_ACROSS = /(^|[^a-z])(h|half|f|full)[-_. ]?sbs([^a-z]|$)|side[-_. ]?by[-_. ]?side|(^|[^a-z0-9])3d([^a-z0-9]|$)/i;
/** Two whole views next to each other are wider than any film. */
const DOUBLE_WIDE = 3;
/** Enough when the name or the size already says so. */
const LIKELY = 0.55;
/** Without any hint the pictures have to tell. Real pairs give 0.85 and more, normal films 0.3 to 0.5, and a few moments of either are odd. */
const CERTAIN = { usual: 0.78, low: 0.65, moments: 3 };

/** Tells whether a film is 3D already, from its name, its shape and how alike both halves are. */
export function detectLayout({ name, width, height, likeness: { across, down } }: LayoutClues): FrameLayout {
  const saysAcross = ACROSS.test(name) && (across.length > 0 || CLEARLY_ACROSS.test(name));
  if ((saysAcross || width / height >= DOUBLE_WIDE) && isLikely(across)) return 'side-by-side';
  if (DOWN.test(name) && isLikely(down)) return 'over-under';
  if (isCertain(across)) return 'side-by-side';
  if (isCertain(down)) return 'over-under';
  return 'mono';
}

function isLikely(likeness: readonly number[]): boolean {
  return likeness.length === 0 || middle(likeness) >= LIKELY;
}

function isCertain(likeness: readonly number[]): boolean {
  return likeness.length >= CERTAIN.moments && middle(likeness) >= CERTAIN.usual && middle(likeness, 0.25) >= CERTAIN.low;
}
