import type { GunPose } from './guns/gun-pose.types';

export type BlasterSlot = 'desktop' | 'left' | 'right';

export interface BlasterPose {
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  pitchDeg: number;
  rollDeg: number;
  /** Age of the muzzle flash, from 0 to 1. At 1 there is none. */
  flashAge: number;
  /** Shots of this gun so far; each one has a different flash. */
  shots: number;
  /** The pieces of the gun and the fingers. */
  gun: GunPose;
}
