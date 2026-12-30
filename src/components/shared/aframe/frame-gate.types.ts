import type { AframeScene, XrFrame } from './aframe.types';

/** Something that can take the frames of a game for itself. */
export interface FrameGate {
  /** True when the game must skip this frame. */
  holds(time: number, scene: AframeScene | undefined, frame?: XrFrame): boolean;
}
