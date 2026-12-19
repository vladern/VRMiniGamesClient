import type { EnemyKind } from '../../domain/pocket-ace.types';

/** Synthwave palette of the design doc: cyan ship, magenta and orange enemy fire, yellow charges. */
export const PALETTE = {
  night: '#070b1f',
  hull: '#59618f',
  ship: '#d8f6ff',
  shipGlow: '#00e5ff',
  core: '#ff2a3d',
  shot: '#5ff3ff',
  bullet: '#ff3fa4',
  bulletDeep: '#5a0a6e',
  charge: '#ffd23f',
  beam: '#fff27a',
  burst: '#ffb347',
  laser: '#ff2a3d',
  shield: '#9fdcff',
} as const;

export const ENEMY_COLOR: Record<EnemyKind, string> = {
  spark: '#ff8a3d',
  bloom: '#ff3fa4',
  fan: '#c86bff',
  scissor: '#ff3a48',
  sower: '#b6ff3d',
  warden: '#4cc8ff',
  mine: '#b6ff3d',
  pod: '#ff4d4d',
  plate: '#ff7a1f',
  hive: '#ff4d4d',
  prism: '#ff4fb4',
  reactor: '#ff9a2e',
};
