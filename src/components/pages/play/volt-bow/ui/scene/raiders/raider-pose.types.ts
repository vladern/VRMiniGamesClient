export type RaiderPart = 'body' | 'eye' | 'ram' | 'tank' | 'coolant' | 'shield' | 'thigh' | 'shin' | 'foot';

export interface RaiderPose {
  /** The body from its place at rest, in meters: to the side, up and ahead. */
  shift: { x: number; y: number; z: number };
  /** Turns of the body around the height of its hips, in radians: forward and to the side. */
  lean: number;
  roll: number;
  /** Turn of the body around the vertical, away from where it goes. */
  turn: number;
  /** Turn of the ball around the vertical, and up. */
  eyeTurn: number;
  eyeUp: number;
  /** Meters that the ram on its back slides ahead. */
  ram: number;
  /** 1 right after an arrow hurts it, then down to 0. */
  flash: number;
}
