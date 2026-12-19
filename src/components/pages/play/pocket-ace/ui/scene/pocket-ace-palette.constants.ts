import type { EnemyKind } from '../../domain/pocket-ace.types';

/** Synthwave palette of the design doc: cyan ship, magenta and orange enemy fire, yellow charges. */
export const PALETTE = {
  night: '#070b1f',
  domeLines: '#2b3f9e',
  floor: '#141a3a',
  ship: '#d8f6ff',
  shipGlow: '#00e5ff',
  core: '#ff2a3d',
  shot: '#5ff3ff',
  bullet: '#ff3fa4',
  charge: '#ffd23f',
  beam: '#fff27a',
  burst: '#ffb347',
} as const;

export const ENEMY_COLOR: Record<EnemyKind, string> = {
  spark: '#ff8a3d',
  bloom: '#ff3fa4',
  fan: '#c86bff',
  hive: '#ff4d4d',
};
