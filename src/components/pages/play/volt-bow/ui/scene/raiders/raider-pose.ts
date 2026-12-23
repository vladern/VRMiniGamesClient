import { eyeYaw } from '../../../domain/engine/raider-eye';
import { BLOW_EVERY_S } from '../../../domain/volt-bow.constants';
import type { Raider } from '../../../domain/volt-bow.types';
import type { RaiderPose } from './raider-pose.types';

/** Radians of the walk for each meter: with this swing, the feet don't slide. */
const STEPS_PER_M = { grunt: 5.2, guard: 5.2, brute: 3.4 };
const SWING = 0.38;
const HURT_S = 0.3;
/** It leans back slowly and rams the gate in this last part of the blow. */
const STRIKE = 0.18;
const BACK = -0.3;
const RAM = 0.42;

/** The robots walk like wading birds: long steps, and a ball that hardly moves while its eye follows the player. */
export function raiderPose({ id, kind, walked, isAttacking, blowS, hurtS, pos, yaw }: Raider): RaiderPose {
  const step = walked * STEPS_PER_M[kind] + id;
  const swing = isAttacking ? 0 : Math.sin(step) * SWING;
  const flash = Math.max(0, 1 - hurtS / HURT_S);
  return {
    lift: isAttacking ? 0 : Math.abs(Math.sin(step)) * -0.03,
    lean: (isAttacking ? ramLean(blowS) : 0.03) - flash * 0.25,
    roll: isAttacking ? 0 : Math.cos(step) * 0.045,
    // In the brute, each leg goes with the one across.
    turns: { body: 0, eye: -flash * 0.4, leg_l: -swing, leg_r: swing, back_l: swing, back_r: -swing, shield: 0 },
    eyeTurn: eyeYaw({ pos }) - yaw,
    flash,
  };
}

/** Lean of the body along a blow: `leftS` goes down to 0 at the hit. */
function ramLean(leftS: number): number {
  const t = 1 - Math.min(1, Math.max(0, leftS / BLOW_EVERY_S));
  if (t < 1 - STRIKE) return RAM + (BACK - RAM) * Math.sin((t / (1 - STRIKE)) * (Math.PI / 2));
  return BACK + (RAM - BACK) * ((t - (1 - STRIKE)) / STRIKE) ** 2;
}
