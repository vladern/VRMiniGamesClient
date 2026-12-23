import { chargeOf } from '../../../domain/engine/cannon';
import { eyeYaw } from '../../../domain/engine/raider-eye';
import { BLOW_EVERY_S } from '../../../domain/volt-bow.constants';
import type { Raider } from '../../../domain/volt-bow.types';
import { LEGS } from './raider-legs.constants';
import type { Walk } from './raider-legs.types';
import type { RaiderPose } from './raider-pose.types';

const HURT_S = 0.3;
/** Roll for each meter that the weight goes to the side. */
const ROLL = 0.9;
/** It pulls back slowly and rams the gate in this last part of the blow. */
const STRIKE = 0.16;
const BACK_M = -0.24;
const RAM_M = 0.34;
/** Forward turn for each meter of the blow, and how much the body goes down with it. */
const RAM_LEAN = 0.9;
const RAM_DIP = 0.35;
/** The ball is loose in its cup: it nods this much, and late, when the body lands. */
const NOD = 1.6;
const NOD_LATE = 0.9;
/** A ram on the back slides further than a body would move, and rattles at each step. */
const RAM_SLIDE = 1.75;
const RATTLE = 0.35;
/** A cannon: it sinks on its legs while it charges, and the shot makes it jump, in this share of the next charge. */
const CROUCH_M = 0.12;
const KICK_M = 0.16;
const KICK_SHARE = 0.1;
/** The head hangs while it is frozen. */
const DROOP = 0.32;
/** A raider that shouts lifts its head this much, and shakes it. */
const SHOUT = { lastsS: 1.2, up: 0.5, shake: 0.05 };

/** Where the body goes over its feet. The feet are the ones that walk (see raider-walk.ts); the body only follows them. */
export function raiderPose(raider: Raider, walk: Walk): RaiderPose {
  const { kind, isAttacking, blowS, hurtS } = raider;
  const { legs, sway, low, bounce, lean: runLean, rock, twist, ram: ramShare } = LEGS[kind];
  const flash = Math.max(0, 1 - hurtS / HURT_S);
  const charge = chargeOf(raider);
  const blow = isAttacking && charge === null ? ramAt(blowS) : 0;
  const ram = blow * (1 - ramShare);
  const shift = { x: 0, y: -Math.abs(ram) * RAM_DIP, z: ram - flash * 0.12 };
  if (charge !== null) shift.y -= CROUCH_M * Math.min(1, charge * 2) - KICK_M * Math.max(0, 1 - charge / KICK_SHARE) ** 2;
  const cycle = 2 * Math.PI * (walk.phase - low);
  shift.y -= bounce * Math.cos(2 * cycle) * walk.pace;
  walk.feet.forEach(({ air }, i) => {
    if (air === null) return;
    shift.x -= Math.sin(Math.PI * air) * legs[i].foot.x * sway;
  });
  const lean = (runLean - rock * Math.cos(cycle)) * walk.pace + ram * RAM_LEAN - flash * 0.3;
  // The ball rolls in its cup, so the eye stays level while the body leans.
  const turn = twist * Math.sin(cycle) * walk.pace;
  const droop = DROOP * Math.min(1, raider.frozenS);
  const nod = bounce * NOD * Math.cos(2 * cycle - NOD_LATE) * walk.pace;
  return { shift, lean, roll: -shift.x * ROLL, turn, eyeTurn: eyeYaw(raider) - walk.yaw - turn, eyeUp: droop + nod - lean * 0.7 - flash * 0.4 - shoutAt(walk.shoutS), ram: ramShare * (blow * RAM_SLIDE + nod * RATTLE), flash };
}

/** How far its head is up while it shouts. */
function shoutAt(agoS: number): number {
  const t = agoS / SHOUT.lastsS;
  return t >= 1 ? 0 : Math.min(1, t * 6, (1 - t) * 3) * (SHOUT.up + SHOUT.shake * Math.sin(agoS * 70));
}

/** Meters ahead of its place along a blow: `leftS` goes down to 0 at the hit. */
function ramAt(leftS: number): number {
  const t = 1 - Math.min(1, Math.max(0, leftS / BLOW_EVERY_S));
  if (t < 1 - STRIKE) return RAM_M + (BACK_M - RAM_M) * Math.sin((t / (1 - STRIKE)) * (Math.PI / 2));
  return BACK_M + (RAM_M - BACK_M) * ((t - (1 - STRIKE)) / STRIKE) ** 2;
}
