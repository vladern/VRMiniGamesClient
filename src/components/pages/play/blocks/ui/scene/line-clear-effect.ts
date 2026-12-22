import { BOARD_COLS } from '../../domain/tetris.constants';
import { VR_CELL } from './tetris-scene.constants';
import type { LineClearEffect, LineClearShard } from './tetris-scene.types';
import { rowY } from './tetris-vr-cubes';

const PALETTE = ['#00f5d4', '#ff2e97', '#ffb703', '#9b5de5'];
const LABELS = ['LINE CLEAR!', 'DOUBLE x2!', 'TRIPLE x3!!'];
const MAX_SHARDS = 24;

/** Flash, flying shards and banner for the rows that were just cleared. */
export function lineClearEffect(rows: number[]): LineClearEffect {
  const rowYs = rows.map((row) => Number(rowY(row).toFixed(3)));
  const averageY = rowYs.reduce((sum, y) => sum + y, 0) / rowYs.length;
  const level = Math.min(LABELS.length, rows.length) - 1;
  const count = Math.min(MAX_SHARDS, rows.length * 10);
  return {
    rowYs,
    shards: Array.from({ length: count }, (_, i) => shard(i, count, rowYs[i % rowYs.length])),
    banner: { y: Number(averageY.toFixed(3)), label: LABELS[level], color: PALETTE[level] },
  };
}

function shard(i: number, count: number, baseY: number): LineClearShard {
  const angle = (i / count) * Math.PI * 2;
  const startX = ((i % BOARD_COLS) - (BOARD_COLS - 1) / 2) * VR_CELL;
  const endX = Math.cos(angle) * (1.1 + (i % 3) * 0.45);
  const endY = baseY + Math.sin(angle) * (0.65 + (i % 4) * 0.25);
  const endZ = 0.35 + (i % 5) * 0.28;
  return {
    startPos: `${startX.toFixed(3)} ${baseY} 0.14`,
    endPos: `${endX.toFixed(3)} ${endY.toFixed(3)} ${endZ.toFixed(3)}`,
    endRot: `${180 + i * 45} ${240 + i * 30} 360`,
    color: PALETTE[i % PALETTE.length],
  };
}
