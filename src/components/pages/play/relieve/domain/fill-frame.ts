import type { PictureArea } from './picture-area.types';

/** Puts a map that only covers `area` in its place in the frame. The bars get the depth of the edge next to them. */
export function fillFrame(map: Uint8Array<ArrayBuffer>, width: number, height: number, area: PictureArea): Uint8Array<ArrayBuffer> {
  if (area.width === 1 && area.height === 1) return map;
  const out = new Uint8Array(map.length);
  const within = (value: number, count: number): number => Math.min(count - 1, Math.max(0, value));
  for (let y = 0; y < height; y++) {
    const row = within((((y + 0.5) / height - area.top) / area.height) * height - 0.5, height);
    const top = Math.floor(row);
    const bottom = within(top + 1, height);
    for (let x = 0; x < width; x++) {
      const column = Math.round(within((((x + 0.5) / width - area.left) / area.width) * width - 0.5, width));
      const above = map[top * width + column];
      out[y * width + x] = Math.round(above + (map[bottom * width + column] - above) * (row - top));
    }
  }
  return out;
}
