import { eyeYaw } from '../../../domain/engine/raider-eye';
import { BLOW_EVERY_S } from '../../../domain/volt-bow.constants';
import type { Raider } from '../../../domain/volt-bow.types';
import { LEGS } from './raider-legs.constants';
import type { Walk } from './raider-legs.types';
import type { RaiderPose } from './raider-pose.types';

const HURT_S = 0.3;
const WALK_LEAN = 0.07;
/** Roll for each meter that the weight goes to the side. */
const ROLL = 0.9;
/** It pulls back slowly and rams the gate in this last part of the blow. */
const STRIKE = 0.16;
const BACK_M = -0.24;
const RAM_M = 0.34;
/** Forward turn for each meter of the blow, and how much the body goes down with it. */
const RAM_LEAN = 0.9;
const RAM_DIP = 0.35;

/** Where the body goes over its feet. The feet are the ones that walk (see raider-walk.ts); the body only follows them. */
export function raiderPose({ kind, isAttacking, blowS, hurtS, pos }: Raider, walk: Walk): RaiderPose {
  const { legs, sway, bob } = LEGS[kind];
  const flash = Math.max(0, 1 - hurtS / HURT_S);
  const ram = isAttacking ? ramAt(blowS) : 0;
  const shift = { x: 0, y: -Math.abs(ram) * RAM_DIP, z: ram - flash * 0.12 };
  walk.feet.forEach(({ air }, i) => {
    if (air === null) return;
    const light = Math.sin(Math.PI * air);
    shift.x -= light * legs[i].foot.x * sway;
    shift.y += light * bob;
  });
  const lean = WALK_LEAN * walk.pace + ram * RAM_LEAN - flash * 0.3;
  // The ball rolls in its cup, so the eye stays level while the body leans.
  return { shift, lean, roll: -shift.x * ROLL, eyeTurn: eyeYaw({ pos }) - walk.yaw, eyeUp: -lean * 0.7 - flash * 0.4, flash };
}

/** Meters ahead of its place along a blow: `leftS` goes down to 0 at the hit. */
function ramAt(leftS: number): number {
  const t = 1 - Math.min(1, Math.max(0, leftS / BLOW_EVERY_S));
  if (t < 1 - STRIKE) return RAM_M + (BACK_M - RAM_M) * Math.sin((t / (1 - STRIKE)) * (Math.PI / 2));
  return BACK_M + (RAM_M - BACK_M) * ((t - (1 - STRIKE)) / STRIKE) ** 2;
}
