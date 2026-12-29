/** The colours of a picture, of four bytes per pixel, less their mean: only how it is laid out is left. */
export function withoutLight(picture: Uint8Array): Float32Array {
  const count = picture.length / 4;
  const layout = new Float32Array(count * 3);
  for (let channel = 0; channel < 3; channel++) {
    let sum = 0;
    for (let i = 0; i < count; i++) sum += picture[i * 4 + channel];
    for (let i = 0; i < count; i++) layout[i * 3 + channel] = picture[i * 4 + channel] - sum / count;
  }
  return layout;
}
