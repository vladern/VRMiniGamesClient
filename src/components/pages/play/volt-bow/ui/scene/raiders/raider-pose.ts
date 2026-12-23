import { BLOW_EVERY_S } from '../../../domain/volt-bow.constants';
import type { Raider } from '../../../domain/volt-bow.types';
import type { RaiderPose } from './raider-pose.types';

/** Radians of the walk for each meter. */
const STEPS_PER_M = { grunt: 6.4, guard: 5.6, brute: 4 };
const HURT_S = 0.3;
/** The arms go up slowly and come down in this last part of the blow. */
const STRIKE = 0.22;
const RAISED = -2.7;
const DOWN = -0.9;
const HOLDING = -0.28;
/** How far the head turns to the player. */
const MAX_LOOK = 0.8;

/** The robots walk like heavy toys: big swings, a bounce on each step and a sway to the sides. */
export function raiderPose({ id, kind, walked, isAttacking, blowS, hurtS, pos, yaw }: Raider): RaiderPose {
  const step = walked * STEPS_PER_M[kind] + id;
  const swing = isAttacking ? 0 : Math.sin(step);
  const arm = isAttacking ? blowTurn(blowS) : null;
  const flash = Math.max(0, 1 - hurtS / HURT_S);
  const holding = kind === 'guard' ? HOLDING : null;
  const bash = isAttacking && holding ? Math.max(0, (blowTurn(blowS) - RAISED) / (DOWN - RAISED)) : 0;
  return {
    lift: isAttacking ? 0 : Math.abs(Math.cos(step)) * 0.05,
    lean: (isAttacking ? 0.12 * bash : 0.06) - flash * 0.3,
    roll: isAttacking ? 0 : Math.sin(step) * 0.05,
    turns: {
      body: 0,
      head: isAttacking ? 0.1 : Math.sin(step * 2) * 0.04 - flash * 0.4,
      arm_l: holding ?? arm ?? swing * 0.6 - 0.15,
      arm_r: holding ?? arm ?? -swing * 0.6 - 0.15,
      leg_l: -swing * 0.55,
      leg_r: swing * 0.55,
      shield: bash * 0.12,
    },
    // Looks at the player, that stands at the origin.
    headTurn: isAttacking ? 0 : Math.max(-MAX_LOOK, Math.min(MAX_LOOK, around(Math.atan2(-pos.x, -pos.z) - yaw))),
    flash,
  };
}

/** The same turn, from half a turn to the left to half a turn to the right. */
const around = (turn: number): number => Math.atan2(Math.sin(turn), Math.cos(turn));

/** Turn of the arms along a blow: `leftS` goes down to 0 at the hit. */
function blowTurn(leftS: number): number {
  const t = 1 - Math.min(1, Math.max(0, leftS / BLOW_EVERY_S));
  if (t < 1 - STRIKE) return DOWN + (RAISED - DOWN) * Math.sin((t / (1 - STRIKE)) * (Math.PI / 2));
  return RAISED + (DOWN - RAISED) * ((t - (1 - STRIKE)) / STRIKE) ** 2;
}
