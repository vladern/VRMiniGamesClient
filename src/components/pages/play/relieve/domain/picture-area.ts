import type { PictureArea } from './picture-area.types';

/** Black in the units the model sees, with some room for the noise of the compression: red, green and blue. */
const DARK = [-1.86, -1.77, -1.54];
/** Share of a line that has to be black for it to be part of a bar. */
const BAR_SHARE = 0.99;
/** With less than this left, it is a dark scene and not a film with bars. */
const LEAST_SHARE = 0.4;

export const WHOLE_FRAME: PictureArea = { left: 0, top: 0, width: 1, height: 1 };

/**
 * Leaves out the black bars of a film, which always come in equal pairs. `picture` holds three channels, one after
 * another. One line more goes on each side with a bar, as the edge of the bar may fall in the middle of it. Null if the
 * picture is too dark to tell.
 */
export function pictureArea(picture: Float32Array, width: number, height: number): PictureArea | null {
  const size = width * height;
  const isDark = (i: number): boolean => DARK.every((limit, channel) => picture[channel * size + i] < limit);
  const isBar = (start: number, step: number, count: number): boolean => {
    let dark = 0;
    for (let i = 0; i < count; i++) if (isDark(start + i * step)) dark++;
    return dark >= count * BAR_SHARE;
  };
  /** How many lines are black at both ends. */
  const pairs = (lines: number, isLineBar: (line: number) => boolean): number => {
    let bars = 0;
    while (bars < lines / 2 && isLineBar(bars) && isLineBar(lines - 1 - bars)) bars++;
    return bars === 0 ? 0 : bars + 1;
  };
  const top = pairs(height, (y) => isBar(y * width, 1, width)) / height;
  const left = pairs(width, (x) => isBar(x, width, height)) / width;
  const area = { left, top, width: 1 - 2 * left, height: 1 - 2 * top };
  return area.width >= LEAST_SHARE && area.height >= LEAST_SHARE ? area : null;
}
