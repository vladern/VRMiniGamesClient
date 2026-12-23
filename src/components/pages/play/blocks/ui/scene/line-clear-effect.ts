import type { LineClearEffect } from './tetris-scene.types';
import { rowY } from './tetris-vr-cubes';

const PALETTE = ['#00f5d4', '#ff2e97', '#ffb703'];
const LABELS = ['LINE CLEAR!', 'DOUBLE x2!', 'TRIPLE x3!!'];

/** Banner for the rows that were just cleared. The cubes burst in `board/block-field.ts`. */
export function lineClearEffect(rows: number[]): LineClearEffect {
  const averageY = rows.reduce((sum, row) => sum + rowY(row), 0) / rows.length;
  const level = Math.min(LABELS.length, rows.length) - 1;
  return { banner: { y: Number(averageY.toFixed(3)), label: LABELS[level], color: PALETTE[level] } };
}
