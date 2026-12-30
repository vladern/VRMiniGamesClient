import type { BarSight, GreyPicture, SeenBars } from './bars.types';
import type { FrameLayout, ViewPart } from './frame-layout.types';
import { viewParts } from './view-parts';

/** Black, with some room for the noise of the compression. */
const DARK = 16;
/** Share of a line that may be lit in a bar, for the same reason. */
const LIT_IN_BAR = 0.01;
/** Share of the first line after the bar with something to see, for its edge to be the edge of the picture. */
const LIT_AT_EDGE = 0.3;
/** With less than this left, it is a dark scene and not a film with bars. */
const LEAST_SHARE = 0.3;

/** The black bars of a frame. In a file with both views, those that both of them have. */
export function seeBars(picture: GreyPicture, layout: FrameLayout): SeenBars {
  const [left, right] = viewParts(layout);
  const first = barsOf(picture, left);
  if (layout === 'mono') return first;
  const second = barsOf(picture, right);
  return { across: smaller(first.across, second.across), down: smaller(first.down, second.down) };
}

function barsOf({ grey, width, height }: GreyPicture, part: ViewPart): SeenBars {
  const columns = Math.round(part.width * width);
  const rows = Math.round(part.height * height);
  const start = Math.round(part.y * height) * width + Math.round(part.x * width);
  const lit = (from: number, step: number, count: number): number => {
    let bright = 0;
    for (let i = 0; i < count; i++) if (grey[from + i * step] >= DARK) bright++;
    return bright / count;
  };
  return {
    across: pair(columns, (x) => lit(start + x, width, rows)),
    down: pair(rows, (y) => lit(start + y * width, 1, columns)),
  };
}

/** Counts the lines that are black at both ends. One more goes with them, as the edge of the bar may fall in the middle of it. */
function pair(lines: number, litShare: (line: number) => number): BarSight | null {
  const isBar = (line: number): boolean => litShare(line) <= LIT_IN_BAR;
  let bars = 0;
  while (bars < lines / 2 && isBar(bars) && isBar(lines - 1 - bars)) bars++;
  if (bars === 0) return { size: 0, isSharp: true };
  const size = (bars + 1) / lines;
  if (1 - 2 * size < LEAST_SHARE) return null;
  return { size, isSharp: Math.min(litShare(bars + 1), litShare(lines - 2 - bars)) >= LIT_AT_EDGE };
}

const smaller = (a: BarSight | null, b: BarSight | null): BarSight | null => (a && b ? (a.size <= b.size ? a : b) : null);
