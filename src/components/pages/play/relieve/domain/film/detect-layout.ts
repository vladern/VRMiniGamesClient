import type { FrameLayout, LayoutClues } from './frame-layout.types';

const ACROSS = /(^|[^a-z])(h|half|f|full)?[-_. ]?sbs([^a-z]|$)|side[-_. ]?by[-_. ]?side/i;
const DOWN = /(^|[^a-z])(h|half|f|full)[-_. ]?(ou|tab)([^a-z]|$)|over[-_. ]?under|top[-_. ]?(and[-_. ]?)?bottom|3d[-_. ](ou|tab)([^a-z]|$)/i;
/** Two whole views next to each other are wider than any film. */
const DOUBLE_WIDE = 3;
/** Enough when the name or the size already says so. SBS is also the name of a TV channel, so a name isn't enough. */
const LIKELY = 0.6;
/** Both views of a real pair are nearly the same picture; the halves of a normal one never are, moment after moment. */
const CERTAIN = 0.95;

/** Tells whether a film is 3D already, from its name, its shape and how alike both halves are. */
export function detectLayout({ name, width, height, acrossLikeness, downLikeness }: LayoutClues): FrameLayout {
  if (ACROSS.test(name) || width / height >= DOUBLE_WIDE) {
    if (agree(acrossLikeness, LIKELY, 0)) return 'side-by-side';
  }
  if (DOWN.test(name) && agree(downLikeness, LIKELY, 0)) return 'over-under';
  if (agree(acrossLikeness, CERTAIN, 2)) return 'side-by-side';
  if (agree(downLikeness, CERTAIN, 2)) return 'over-under';
  return 'mono';
}

const agree = (likeness: readonly number[], least: number, samples: number): boolean =>
  likeness.length >= samples && likeness.every((value) => value >= least);
