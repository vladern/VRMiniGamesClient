import { MIN_PULL } from '../../domain/volt-bow.constants';
import type { VoltBowState } from '../../domain/volt-bow.types';
import type { BowHold } from '../input/bow-hold.types';
import type { HintContext } from './hint-for.types';

/** The next thing to do, until the player has knocked down the first machine. Empty when no help is needed. */
export function hintFor({ status, score, wave }: VoltBowState, hold: BowHold | null, context: HintContext): readonly string[] {
  const { isInVr, hasShot, lightKey } = context;
  if (status === 'wave' && score === 0) return ['KEEP THE MACHINES AWAY FROM THE GATE', 'SHOOT THE ROUND TARGETS TO SET OFF THE TRAPS'];
  if (status === 'wave' && wave === 1 && lightKey) return [`${lightKey}: EXPLOSIVE ARROW`];
  if (status !== 'ready') return [];
  if (!isInVr) return hold?.isDrawing ? ['AIM AT THE GONG AND LET GO'] : ['HOLD TO DRAW THE BOW, LET GO TO SHOOT'];
  if (!hold) return ['TURN ON BOTH CONTROLLERS'];
  if (hold.isDrawing) return hold.pull < 0.7 ? ['PULL THE STRING BACK, TO YOUR CHIN'] : ['LOOK THROUGH THE RING OF THE BOW', 'PUT ITS DOT ON THE GONG AND LET GO'];
  if (hasShot && hold.pull < MIN_PULL) return ['LONGER DRAW, FURTHER ARROW', 'SIDE BUTTON: CHANGE HANDS'];
  return hold.isInReach ? ['HOLD THE TRIGGER'] : ['BRING THE ARROW TO THE STRING'];
}
