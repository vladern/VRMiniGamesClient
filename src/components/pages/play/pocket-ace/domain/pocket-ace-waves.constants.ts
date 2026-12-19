import type { WaveSpec } from './pocket-ace.types';

/** Sector 1 of the design doc: four waves and the Hive. */
export const SECTOR_ONE: readonly WaveSpec[] = [
  { name: 'WAVE 1', groups: [{ kind: 'spark', count: 8, everyS: 0.7, delayS: 0 }] },
  {
    name: 'WAVE 2',
    groups: [
      { kind: 'spark', count: 6, everyS: 0.9, delayS: 0 },
      { kind: 'bloom', count: 2, everyS: 3, delayS: 1.5 },
    ],
  },
  {
    name: 'WAVE 3',
    groups: [
      { kind: 'fan', count: 3, everyS: 2, delayS: 0 },
      { kind: 'spark', count: 4, everyS: 1.2, delayS: 3 },
    ],
  },
  {
    name: 'WAVE 4',
    groups: [
      { kind: 'bloom', count: 4, everyS: 1.5, delayS: 0 },
      { kind: 'fan', count: 2, everyS: 2.5, delayS: 3 },
    ],
  },
  { name: 'BOSS: HIVE', groups: [{ kind: 'hive', count: 1, everyS: 0, delayS: 0 }] },
];
