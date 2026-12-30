import type { FrameLayout, LayoutClues } from './frame-layout.types';

const ACROSS = /(^|[^a-z])(h|half|f|full)?[-_. ]?sbs([^a-z]|$)|side[-_. ]?by[-_. ]?side/i;
const DOWN = /(^|[^a-z])(h|half|f|full)[-_. ]?(ou|tab)([^a-z]|$)|over[-_. ]?under|top[-_. ]?(and[-_. ]?)?bottom|3d[-_. ](ou|tab)([^a-z]|$)/i;
/** SBS alone is also the name of a TV channel. */
const CLEARLY_ACROSS = /(^|[^a-z])(h|half|f|full)[-_. ]?sbs([^a-z]|$)|side[-_. ]?by[-_. ]?side|(^|[^a-z0-9])3d([^a-z0-9]|$)/i;
/** Two whole views next to each other are wider than any film. */
const DOUBLE_WIDE = 3;
/** Enough when the name or the size already says so. */
const LIKELY = 0.6;
/** Without any hint the pictures have to tell: both views of a real pair are nearly the same one, moment after moment. */
const CERTAIN = { usual: 0.9, least: 0.8, moments: 3 };

/** Tells whether a film is 3D already, from its name, its shape and how alike both halves are. */
export function detectLayout({ name, width, height, likeness: { across, down } }: LayoutClues): FrameLayout {
  const saysAcross = ACROSS.test(name) && (across.length > 0 || CLEARLY_ACROSS.test(name));
  if ((saysAcross || width / height >= DOUBLE_WIDE) && across.every((value) => value >= LIKELY)) return 'side-by-side';
  if (DOWN.test(name) && down.every((value) => value >= LIKELY)) return 'over-under';
  if (isCertain(across)) return 'side-by-side';
  if (isCertain(down)) return 'over-under';
  return 'mono';
}

function isCertain(likeness: readonly number[]): boolean {
  if (likeness.length < CERTAIN.moments) return false;
  const sorted = [...likeness].sort((a, b) => a - b);
  return sorted[0] >= CERTAIN.least && sorted[sorted.length >> 1] >= CERTAIN.usual;
}
