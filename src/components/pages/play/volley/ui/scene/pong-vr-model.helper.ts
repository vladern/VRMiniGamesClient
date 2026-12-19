import type { TablePongShotTag } from '../../domain/table-pong.engine';
import { P1_Z_MAX, P1_Z_MIN, TABLE_HALF_L, TABLE_HALF_W } from '../../domain/table-pong.engine';

/** Gap between the player (rig origin) and the near edge of the table, in meters. */
export const TABLE_NEAR_GAP = 0.32;
/** World z of the table center. Table space z = world z - TABLE_CENTER_Z. */
export const TABLE_CENTER_Z = -(TABLE_NEAR_GAP + TABLE_HALF_L);
export const DEFAULT_TABLE_TOP_Y = 0.8;
export const MIN_TABLE_TOP_Y = 0.5;
export const MAX_TABLE_TOP_Y = 1.3;
/** The paddle sits this far below the controller grip when the table height is recalibrated. */
export const HAND_ABOVE_TABLE = 0.05;

export interface PongBallPalette {
  coreEmissive: string;
  haloColor: string;
  haloEmissive: string;
  lightColor: string;
  trailColor: string;
  trailEmissive: string;
  intensity: number;
}

export interface PointerRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface TableCameraPose {
  /** Camera world height (m). */
  y: number;
  /** Camera world z (m). */
  z: number;
  /** Pitch around x in degrees; negative looks down. */
  pitchDeg: number;
  /** Vertical field of view in degrees. */
  fovDeg: number;
}

export function resolvePongBallPalette(shotTag: TablePongShotTag): PongBallPalette {
  if (shotTag === 'curve') {
    return {
      coreEmissive: '#00f5d4',
      haloColor: '#00f5d4',
      haloEmissive: '#00f5d4',
      lightColor: '#00f5d4',
      trailColor: '#00f5d4',
      trailEmissive: '#00f5d4',
      intensity: 1.35,
    };
  }

  if (shotTag === 'smash') {
    return {
      coreEmissive: '#ff2e97',
      haloColor: '#ffb703',
      haloEmissive: '#ff2e97',
      lightColor: '#ff2e97',
      trailColor: '#ff2e97',
      trailEmissive: '#ff2e97',
      intensity: 1.4,
    };
  }

  return {
    coreEmissive: '#ffffff',
    haloColor: '#ffffff',
    haloEmissive: '#9bf6ff',
    lightColor: '#e0fbff',
    trailColor: '#ffffff',
    trailEmissive: '#9bf6ff',
    intensity: 1.0,
  };
}

/** Table height after a grip recalibration: just under the hand, within sane limits. */
export function tableTopFromHand(handY: number): number {
  return Math.max(MIN_TABLE_TOP_Y, Math.min(MAX_TABLE_TOP_Y, handY - HAND_ABOVE_TABLE));
}

/** A controller position in world (rig) space projected onto the table, in table space. */
export function handToTable(hand: { x: number; z: number }): { x: number; z: number } {
  return { x: hand.x, z: hand.z - TABLE_CENTER_Z };
}

/**
 * Keeps forward and backward hand movement alive wherever the player stands. While the hand is
 * inside the paddle zone the offset does not change; past either end it slides along, so the
 * paddle answers as soon as the hand turns around instead of staying stuck at the edge.
 */
export function slideHandIntoZone(handZ: number, offset: number): { z: number; offset: number } {
  const z = Math.max(P1_Z_MIN, Math.min(P1_Z_MAX, handZ + offset));
  return { z, offset: z - handZ };
}

/**
 * Casts a ray from the (non-XR) camera through a pointer position and returns where it meets
 * the table top, in table space. Returns null when the rect is empty or the ray misses downwards.
 */
export function projectPointerToTable(
  clientX: number,
  clientY: number,
  rect: PointerRect,
  camera: TableCameraPose,
  tableTopY: number
): { x: number; z: number } | null {
  if (rect.width <= 0 || rect.height <= 0) return null;
  const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
  const ny = 1 - ((clientY - rect.top) / rect.height) * 2;
  const tanHalf = Math.tan(((camera.fovDeg / 2) * Math.PI) / 180);
  const dx = nx * tanHalf * (rect.width / rect.height);
  const dyCam = ny * tanHalf;
  const dzCam = -1;
  const p = (camera.pitchDeg * Math.PI) / 180;
  const dy = dyCam * Math.cos(p) - dzCam * Math.sin(p);
  const dz = dyCam * Math.sin(p) + dzCam * Math.cos(p);
  if (dy >= -1e-6) return null;
  const t = (tableTopY - camera.y) / dy;
  if (t <= 0) return null;
  return { x: dx * t, z: camera.z + dz * t - TABLE_CENTER_Z };
}

/** X positions of the dashes of the classic center line, which runs across the table at z = 0. */
export function buildCenterDashes(dashLen = 0.05, gap = 0.05): number[] {
  const xs: number[] = [];
  const step = dashLen + gap;
  const count = Math.floor((2 * TABLE_HALF_W + gap) / step);
  const start = -((count * step - gap) / 2) + dashLen / 2;
  for (let i = 0; i < count; i++) xs.push(Number((start + i * step).toFixed(4)));
  return xs;
}
