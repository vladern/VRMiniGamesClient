import { BOARD_COLS, BOARD_ROWS } from '../../domain/tetris.constants';
import type { GuideBeam, LineClearEffect } from './tetris-scene.types';

/** Size of a board cell in the VR scene, in meters. */
export const VR_CELL = 0.25;
export const WELL_WIDTH = BOARD_COLS * VR_CELL;
export const WELL_HEIGHT = BOARD_ROWS * VR_CELL;
/** Center of the board in the scene; its base rests on the dais. */
export const WELL_Y = 2.35;
export const WELL_Z = -4.5;

export const LINE_CLEAR_MS = 780;
export const HARD_DROP_BEAM_MS = 240;
export const NOTE_MS = 900;

export const NO_LINE_CLEAR: LineClearEffect = { rowYs: [], shards: [], banner: null };
export const NO_GUIDE_BEAM: GuideBeam = { visible: false, x: 0, centerY: 0, height: 0.01, color: '#00f5d4' };

export const CORRIDOR_PILLARS = [-5.0, -8.5, -12.0, -15.5].flatMap((z, i) => [
  { x: -5.4, z, stripX: -4.93, strip: i % 2 === 0 ? '#ff2e97' : '#9b5de5' },
  { x: 5.4, z, stripX: 4.93, strip: i % 2 === 0 ? '#ff2e97' : '#9b5de5' },
]);

export const TELEMETRY_BARS = [
  { x: -0.45, h: 0.55, color: '#00f5d4', dur: 620 },
  { x: -0.3, h: 0.85, color: '#00f5d4', dur: 780 },
  { x: -0.15, h: 0.4, color: '#9b5de5', dur: 540 },
  { x: 0, h: 0.95, color: '#ff2e97', dur: 860 },
  { x: 0.15, h: 0.6, color: '#9b5de5', dur: 700 },
  { x: 0.3, h: 0.75, color: '#00f5d4', dur: 580 },
  { x: 0.45, h: 0.45, color: '#ff2e97', dur: 820 },
];

export const HARD_DROP_SPARKS = [
  { dx: -0.45, dy: 0.32, dz: 0.32 },
  { dx: -0.22, dy: 0.48, dz: -0.18 },
  { dx: 0.22, dy: 0.48, dz: 0.28 },
  { dx: 0.45, dy: 0.32, dz: -0.15 },
  { dx: -0.38, dy: 0.14, dz: -0.22 },
  { dx: 0.38, dy: 0.14, dz: 0.26 },
  { dx: -0.15, dy: 0.52, dz: 0.38 },
  { dx: 0.15, dy: 0.52, dz: -0.2 },
];
