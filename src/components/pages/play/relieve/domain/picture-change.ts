const COLUMNS = 16;
const ROWS = 9;

/** Compares each picture with the one before in a tiny size, where a moving camera changes little and a new shot a lot. */
export class PictureChange {
  private previous: Float32Array | null = null;

  /** Mean change since the last picture, in its own units. `picture` holds three channels, one after another. The first one is all new. */
  measure(picture: Float32Array, width: number, height: number): number {
    const cells = this.shrink(picture, width, height);
    const { previous } = this;
    this.previous = cells;
    if (!previous) return Infinity;
    return cells.reduce((sum, value, i) => sum + Math.abs(value - previous[i]), 0) / cells.length;
  }

  private shrink(picture: Float32Array, width: number, height: number): Float32Array {
    const cells = new Float32Array(COLUMNS * ROWS * 3);
    const counts = new Uint32Array(cells.length);
    for (let i = 0; i < width * height * 3; i++) {
      const x = i % width;
      const y = Math.floor(i / width) % height;
      const channel = Math.floor(i / (width * height));
      const cell = (channel * ROWS + Math.floor((y * ROWS) / height)) * COLUMNS + Math.floor((x * COLUMNS) / width);
      cells[cell] += picture[i];
      counts[cell]++;
    }
    return cells.map((value, i) => value / counts[i]);
  }
}
