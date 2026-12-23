import type { Solid } from './engine/hit-tests.types';
import { STREET_Y } from './volt-bow.constants';

/** Middle, length and height of the stalls of the left side; the right ones go 30 cm further with the heights the other way round. */
const STALLS = [
  [9, 3.6, 3.2],
  [12.9, 3.7, 2.7],
  [16.9, 3.8, 3.6],
  [21, 3.8, 3],
  [25.2, 3.9, 3.9],
] as const;
const FRONT_X = 3.42;
const DEEP = 2.6;
const UNDER = -9;

const box = (x: readonly [number, number], y: readonly [number, number], z: readonly [number, number]): Solid => ({
  min: { x: x[0], y: y[0], z: z[0] },
  max: { x: x[1], y: y[1], z: z[1] },
});

const stalls = STALLS.flatMap(([at, long, high], i) => {
  const right = STALLS[STALLS.length - 1 - i][2];
  return [
    box([-FRONT_X - DEEP, -FRONT_X], [UNDER, STREET_Y + high], [-at - long / 2, -at + long / 2]),
    box([FRONT_X, FRONT_X + DEEP], [UNDER, STREET_Y + right], [-at - 0.3 - long / 2, -at - 0.3 + long / 2]),
  ];
});

/** What an arrow can hit besides the targets. The sizes match scripts/blender/build_bow_street.py. */
export const SOLIDS: readonly Solid[] = [
  // Parapet of the balcony
  box([-1.85, 1.85], [0, 0.77], [-0.98, -0.88]),
  // Torii
  box([-3.55, -3.15], [STREET_Y, 3.8], [-6.2, -5.8]),
  box([3.15, 3.55], [STREET_Y, 3.8], [-6.2, -5.8]),
  box([-3.95, 3.95], [2.9, 3.14], [-6.13, -5.87]),
  box([-1.72, 1.72], [3.14, 3.86], [-6.07, -5.93]),
  box([-4.6, 4.6], [3.86, 4.35], [-6.2, -5.8]),
  ...stalls,
  // Tunnel and the sign over it
  box([-5.05, -2.45], [UNDER, STREET_Y + 4.9], [-32.1, -28.5]),
  box([2.45, 5.05], [UNDER, STREET_Y + 4.9], [-32.1, -28.5]),
  box([-5.05, 5.05], [STREET_Y + 3.4, STREET_Y + 4.9], [-32.1, -28.5]),
  box([-2.45, 2.45], [STREET_Y, STREET_Y + 3.6], [-33, -31]),
  box([-2.3, 2.3], [STREET_Y + 5.4, STREET_Y + 8], [-29.2, -28.9]),
];
