import type { PictureArea } from './picture-area.types';

/** Black in the units the model sees, with some room for the noise of the compression: red, green and blue. */
const DARK = [-1.86, -1.77, -1.54];
/** Share of a line that has to be black for it to be part of a bar. */
const BAR_SHARE = 0.99;
/** With less than this left, it is a dark scene and not a film with bars. */
const LEAST_SHARE = 0.4;

/** Leaves out the black bars of a film. `picture` holds three channels, one after another. */
export function pictureArea(picture: Float32Array, width: number, height: number): PictureArea {
  const size = width * height;
  const isDark = (i: number): boolean => DARK.every((limit, channel) => picture[channel * size + i] < limit);
  const isBar = (start: number, step: number, count: number): boolean => {
    let dark = 0;
    for (let i = 0; i < count; i++) if (isDark(start + i * step)) dark++;
    return dark >= count * BAR_SHARE;
  };
  const isRowBar = (y: number): boolean => isBar(y * width, 1, width);
  const isColumnBar = (x: number): boolean => isBar(x, width, height);

  let [top, bottom, left, right] = [0, height, 0, width];
  while (top < bottom && isRowBar(top)) top++;
  while (bottom > top && isRowBar(bottom - 1)) bottom--;
  while (left < right && isColumnBar(left)) left++;
  while (right > left && isColumnBar(right - 1)) right--;
  const area = { left, top, width: right - left, height: bottom - top };
  return area.width >= width * LEAST_SHARE && area.height >= height * LEAST_SHARE ? area : { left: 0, top: 0, width, height };
}
