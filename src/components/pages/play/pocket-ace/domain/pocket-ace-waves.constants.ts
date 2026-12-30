import type { WaveGroup, WaveSpec } from './pocket-ace.types';

/** Waves in each sector, with its boss. */
export const SECTOR_WAVES = 5;

const SPARKS_8: WaveGroup = { kind: 'spark', count: 8, everyS: 0.7, delayS: 0 };

/** Sector 1: the basics. Its boss teaches to choose the target. */
export const SECTOR_ONE: readonly WaveSpec[] = [
  { name: 'WAVE 1', sector: 0, groups: [SPARKS_8] },
  {
    name: 'WAVE 2',
    sector: 0,
    groups: [
      { kind: 'spark', count: 6, everyS: 0.9, delayS: 0 },
      { kind: 'bloom', count: 2, everyS: 3, delayS: 1.5 },
    ],
  },
  {
    name: 'WAVE 3',
    sector: 0,
    groups: [
      { kind: 'fan', count: 3, everyS: 2, delayS: 0 },
      { kind: 'spark', count: 4, everyS: 1.2, delayS: 3 },
    ],
  },
  {
    name: 'WAVE 4',
    sector: 0,
    groups: [
      { kind: 'bloom', count: 4, everyS: 1.5, delayS: 0 },
      { kind: 'fan', count: 2, everyS: 2.5, delayS: 3 },
    ],
  },
  { name: 'THE HIVE', sector: 0, boss: 'hive', groups: [{ kind: 'hive', count: 1, everyS: 0, delayS: 0 }] },
];

/** Sector 2: lasers and mines. Its boss teaches to read the warnings. */
export const SECTOR_TWO: readonly WaveSpec[] = [
  {
    name: 'WAVE 1',
    sector: 1,
    groups: [
      { kind: 'scissor', count: 2, everyS: 4, delayS: 0 },
      { kind: 'spark', count: 10, everyS: 1.2, delayS: 2 },
      { kind: 'fan', count: 2, everyS: 4, delayS: 5 },
    ],
  },
  {
    name: 'WAVE 2',
    sector: 1,
    groups: [
      { kind: 'bloom', count: 5, everyS: 1, delayS: 0 },
      { kind: 'scissor', count: 2, everyS: 5, delayS: 3 },
      { kind: 'fan', count: 2, everyS: 3, delayS: 7 },
    ],
  },
  {
    name: 'WAVE 3',
    sector: 1,
    groups: [
      { kind: 'sower', count: 3, everyS: 5, delayS: 0 },
      { kind: 'fan', count: 4, everyS: 2.5, delayS: 2 },
      { kind: 'spark', count: 4, everyS: 2, delayS: 6 },
    ],
  },
  {
    name: 'WAVE 4',
    sector: 1,
    pace: 1.1,
    groups: [
      { kind: 'spark', count: 8, everyS: 1.5, delayS: 0 },
      { kind: 'bloom', count: 3, everyS: 2, delayS: 1 },
      { kind: 'sower', count: 2, everyS: 6, delayS: 3 },
      { kind: 'fan', count: 3, everyS: 2, delayS: 6 },
      { kind: 'scissor', count: 2, everyS: 4, delayS: 9 },
    ],
  },
  { name: 'THE PRISM', sector: 1, boss: 'prism', pace: 1.2, groups: [{ kind: 'prism', count: 1, everyS: 0, delayS: 0 }] },
];

/** Sector 3: everything at once. */
export const SECTOR_THREE: readonly WaveSpec[] = [
  {
    name: 'WAVE 1',
    sector: 2,
    pace: 1.1,
    groups: [
      { kind: 'warden', count: 2, everyS: 4, delayS: 0 },
      { kind: 'bloom', count: 4, everyS: 3, delayS: 2 },
    ],
  },
  {
    name: 'WAVE 2',
    sector: 2,
    pace: 1.1,
    groups: [
      { kind: 'scissor', count: 4, everyS: 3, delayS: 0 },
      { kind: 'spark', count: 12, everyS: 1.2, delayS: 2 },
      { kind: 'fan', count: 2, everyS: 4, delayS: 6 },
    ],
  },
  {
    name: 'WAVE 3',
    sector: 2,
    pace: 1.15,
    groups: [
      { kind: 'sower', count: 3, everyS: 4, delayS: 0 },
      { kind: 'warden', count: 3, everyS: 5, delayS: 2 },
    ],
  },
  {
    name: 'WAVE 4',
    sector: 2,
    pace: 1.2,
    groups: [
      { kind: 'bloom', count: 3, everyS: 2, delayS: 0 },
      { kind: 'fan', count: 3, everyS: 2, delayS: 3 },
      { kind: 'spark', count: 8, everyS: 1.8, delayS: 4 },
      { kind: 'warden', count: 2, everyS: 5, delayS: 6 },
      { kind: 'scissor', count: 2, everyS: 4, delayS: 10 },
      { kind: 'sower', count: 1, everyS: 0, delayS: 13 },
    ],
  },
  {
    name: 'THE REACTOR',
    sector: 2,
    boss: 'reactor',
    pace: 1.25,
    groups: [{ kind: 'reactor', count: 1, everyS: 0, delayS: 0 }],
  },
];

export const CAMPAIGN: readonly WaveSpec[] = [...SECTOR_ONE, ...SECTOR_TWO, ...SECTOR_THREE];
