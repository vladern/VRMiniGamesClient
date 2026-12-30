import type { Bars, GreyPicture } from './bars.types';

/** A smaller copy of what is inside the bars, each pixel the average of those it stands for. */
export function shrinkGrey({ grey, width, height }: GreyPicture, bars: Bars, columns: number, rows: number): GreyPicture {
  const left = bars.across * width;
  const top = bars.down * height;
  const across = (width - 2 * left) / columns;
  const down = (height - 2 * top) / rows;
  const small = new Uint8Array(columns * rows);
  for (let row = 0; row < rows; row++) {
    const [y0, y1] = pixels(top + row * down, down, height);
    for (let column = 0; column < columns; column++) {
      const [x0, x1] = pixels(left + column * across, across, width);
      let sum = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) sum += grey[y * width + x];
      small[row * columns + column] = Math.round(sum / ((y1 - y0) * (x1 - x0)));
    }
  }
  return { grey: small, width: columns, height: rows };
}

/** The whole pixels from `start` on, at least one. */
function pixels(start: number, length: number, most: number): [number, number] {
  const from = Math.min(most - 1, Math.floor(start + 0.001));
  return [from, Math.min(most, Math.max(from + 1, Math.floor(start + length + 0.001)))];
}
