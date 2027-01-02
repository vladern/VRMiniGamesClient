import type { AblastDeflectorPose, AblastState, Vec3 } from '../../domain/ablast.types';
import type { AblastWeaponAnimator } from '../scene/ablast-weapon-anim.helper';
import type { VisorContext } from '../scene/visor-model.types';

/** What the scene draws in one frame. */
export interface AblastFrame {
  state: AblastState;
  dt: number;
  nowS: number;
  /** How much the view of a flat screen turns to the right, in radians. */
  turn: number;
  guns: AblastWeaponAnimator;
  /** Disc held on a flat screen, in world space; in a headset it hangs from the hand. */
  deflector: AblastDeflectorPose | null;
  /** Where the last hit came from, and when. */
  lastHit: { from: Vec3; atS: number } | null;
  visor: Omit<VisorContext, 'inVr' | 'reducedMotion' | 'accent'>;
}

export type HandSide = 'left' | 'right';

export interface HandGrip {
  side: HandSide;
  held: boolean;
}
