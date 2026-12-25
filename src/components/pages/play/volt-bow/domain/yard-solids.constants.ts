import type { Post, Solid } from './engine/hit-tests.types';
import { BLOCK, CANAL_Y, YARD_Y } from './yard.constants';

const UNDER = -10;
const WALK_Y = -0.75;

const box = (x: readonly [number, number], y: readonly [number, number], z: readonly [number, number]): Solid => ({
  min: { x: x[0], y: y[0], z: z[0] },
  max: { x: x[1], y: y[1], z: z[1] },
});

/** What an arrow can hit besides the targets and the slopes. The same blocks as in scripts/blender/build_bow_yard.py. */
export const SOLIDS: readonly Solid[] = [
  // The yard, with the way out of the canal cut in it
  box([-14, -8.6], [UNDER, YARD_Y], [-19, -1.05]),
  box([-8.6, -5.9], [UNDER, YARD_Y], [-14.8, -1.05]),
  box([-5.9, 8.2], [UNDER, YARD_Y], [-19, -1.05]),
  box([8.2, 10.4], [UNDER, YARD_Y], [-12.6, -8.4]),
  // The canal and the terraces around it
  box([-14, 22], [UNDER, CANAL_Y], [-25, -19]),
  box([11.2, 22], [UNDER, CANAL_Y], [-19, -14.6]),
  box([-6, 22], [UNDER, -2.6], [-32, -25]),
  box([-24, -6], [UNDER, -0.4], [-40, -25]),
  box([-24, -14], [UNDER, -2.1], [-25, -1]),
  box([-6, -3], [UNDER, -0.4], [-40, -32]),
  box([-3, 3], [UNDER, -1], [-44, -31.5]),
  box([3, 20], [UNDER, 0.4], [-44, -32]),
  box([-13.6, -10.5], [YARD_Y, YARD_Y + 0.8], [-6.5, -3]),
  // The corner where the player stands
  box([-2.1, 2.1], [UNDER, 0], [-1.05, 2.6]),
  box([-2.1, 2.1], [0, 0.6], [-1.05, -0.78]),
  box([-2.1, -1.8], [0, 0.6], [-0.78, 2.6]),
  box([1.8, 2.1], [0, 0.6], [-0.78, 2.6]),
  // The wall to the gate, the gate and its tower
  box([2.1, 8.4], [UNDER, WALK_Y], [-0.75, 0.9]),
  box([8.2, 10.4], [UNDER, WALK_Y], [-8.4, 1.5]),
  box([8.2, 8.45], [WALK_Y, 0.05], [-8.4, 1.5]),
  box([8.2, 10.4], [UNDER, WALK_Y], [-14.8, -12.6]),
  box([8.2, 8.45], [WALK_Y, 0.05], [-14.8, -12.6]),
  box([8.2, 10.4], [-0.95, 0.35], [-12.6, -8.4]),
  box([8.6, 8.9], [YARD_Y, -0.95], [-12.6, -8.4]),
  box([7.7, 11.2], [UNDER, 2.4], [-18.6, -14.6]),
  box([7.45, 11.45], [2.4, 2.9], [-18.85, -14.35]),
  // Pillars of the bridge and its landing
  box([2.3, 3], [YARD_Y, 0.6], [-18.9, -18.2]),
  box([-2.6, -1.9], [YARD_Y, 0.6], [-18.9, -18.2]),
  box([-1.4, 1.8], [YARD_Y, -2.62], [-19, -17.6]),
  // The crane
  box([-13.2, -12], [YARD_Y, 2.6], [-10.8, -9.6]),
  box([-12.8, -7.2], [2.03, 2.37], [-10.35, -10.05]),
];

/** The block that hangs from the crane, with its foot at a height. */
export function blockAt(footY: number): Solid {
  const half = BLOCK.size / 2;
  return box([BLOCK.x - half, BLOCK.x + half], [footY, footY + BLOCK.high], [BLOCK.z - half, BLOCK.z + half]);
}

/** With some room for how they lean. */
const TRUNK_R = 0.35;

/** The post of the gong and the trunks of the trees; an arrow goes through their leaves. */
export const POSTS: readonly Post[] = [
  { foot: { x: -3.2, y: YARD_Y, z: -7.86 }, r: 0.08, height: 6.95 },
  { foot: { x: -17.4, y: -0.4, z: -31 }, r: TRUNK_R, height: 4.1 },
  { foot: { x: -12.5, y: -0.4, z: -36 }, r: TRUNK_R, height: 3.3 },
  { foot: { x: -20.9, y: -2.1, z: -19 }, r: TRUNK_R, height: 3.6 },
  { foot: { x: 7.3, y: 0.4, z: -36 }, r: TRUNK_R, height: 3.9 },
  { foot: { x: 14.6, y: 0.4, z: -33.5 }, r: TRUNK_R, height: 4.4 },
  { foot: { x: -4.5, y: -0.4, z: -38 }, r: TRUNK_R, height: 3 },
  { foot: { x: 18.1, y: -2.6, z: -27 }, r: TRUNK_R, height: 3.3 },
];
