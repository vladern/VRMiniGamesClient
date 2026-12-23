import { MIN_PULL } from '../../domain/volt-bow.constants';
import type { VoltBowState } from '../../domain/volt-bow.types';
import type { BowHold } from '../input/bow-hold.types';

/** The next thing to do, until the player has knocked down the first machine. Empty when no help is needed. */
export function hintFor({ status, score }: VoltBowState, hold: BowHold | null, isInVr: boolean, hasShot: boolean): readonly string[] {
  if (status === 'wave' && score === 0) return ['KEEP THE MACHINES AWAY FROM THE GATE', 'SHOOT THE ROUND TARGETS TO SET OFF THE TRAPS'];
  if (status !== 'ready') return [];
  if (!isInVr) return hold?.isDrawing ? ['AIM AT THE GONG AND LET GO'] : ['HOLD TO DRAW THE BOW, LET GO TO SHOOT'];
  if (!hold) return ['TURN ON BOTH CONTROLLERS'];
  if (hold.isDrawing) return hold.pull < 0.7 ? ['PULL THE STRING BACK'] : ['AIM AT THE GONG AND LET GO'];
  if (hasShot && hold.pull < MIN_PULL) return ['LONGER DRAW, FURTHER ARROW', 'SIDE BUTTON: CHANGE HANDS'];
  return hold.isInReach ? ['HOLD THE TRIGGER'] : ['BRING THE ARROW TO THE STRING'];
}
