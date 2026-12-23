export type RaiderPart = 'body' | 'head' | 'arm_l' | 'arm_r' | 'leg_l' | 'leg_r' | 'shield';

export interface RaiderPose {
  /** Up from the street, in meters. */
  lift: number;
  /** Turns of the whole robot, in radians: forward (negative is backwards) and to the side. */
  lean: number;
  roll: number;
  /** Turn of each part around its own joint; negative swings a limb forward. */
  turns: Record<RaiderPart, number>;
  headTurn: number;
  /** 1 right after an arrow hurts it, then down to 0. */
  flash: number;
}
