import { groundY } from '../../../domain/engine/ground';
import { add, along, turned } from '../../../domain/engine/vec';
import type { Vec3 } from '../../../domain/volt-bow.types';
import { LEGS } from './raider-legs.constants';
import type { Foot, GaitSpec, LegSpec, Walk, Walker } from './raider-legs.types';

/** A raider that stops still moves its feet, at this many cycles each second, until they are in their place. */
const SETTLE_PER_S = 0.9;
const IN_PLACE_M = 0.09;
/** With less than this left of its turn, a foot waits for the next one. */
const LATEST = 0.6;
const TURN_PER_S = 7;
const PACE_PER_S = 8;
/** Under 1, a foot is at its highest early in its step: it kicks up behind and then reaches ahead. */
const KICK = 0.72;
/** Feet look for the ground from this far over the raider. */
const LOOK_FROM_M = 0.4;

export function newWalk({ id, kind, pos, yaw, walked }: Walker): Walk {
  const feet = LEGS[kind].legs.map(({ foot }): Foot => {
    const at = onGround(add(pos, turned({ ...foot, y: 0 }, yaw)), pos.y);
    return { at, from: at, air: null, late: 0 };
  });
  return { phase: (id * 0.37) % 1, walked, yaw, pace: 0, feet, shoutS: 9 };
}

/** Moves the feet one frame, and returns the places of the ones that land. A foot on the ground doesn't move at all: the body goes over it. */
export function stepWalk(walk: Walk, { kind, pos, yaw, walked }: Walker, dt: number): Vec3[] {
  const spec = LEGS[kind];
  const gone = walked - walk.walked;
  walk.walked = walked;
  const isWalking = gone > 1e-5;
  walk.pace += ((isWalking ? 1 : 0) - walk.pace) * Math.min(1, dt * PACE_PER_S);
  walk.yaw += around(yaw - walk.yaw) * Math.min(1, dt * TURN_PER_S);
  const homes = spec.legs.map(({ foot }) => add(pos, turned({ ...foot, y: 0 }, walk.yaw)));
  const isInPlace = walk.feet.map(({ at, air }, i) => air === null && Math.hypot(at.x - homes[i].x, at.z - homes[i].z) < IN_PLACE_M);
  if (!isWalking && isInPlace.every(Boolean)) return [];
  walk.phase += isWalking ? gone / spec.stride : dt * SETTLE_PER_S;
  const landed: Vec3[] = [];
  walk.feet.forEach((foot, i) => {
    const turn = airOf(walk.phase, spec.legs[i], spec);
    if (turn === null) {
      if (land(foot, pos.y)) landed.push(foot.at);
      return;
    }
    if (foot.air === null) {
      if (turn > LATEST || (!isWalking && isInPlace[i])) return;
      foot.from = foot.at;
      foot.late = turn;
    }
    const air = (turn - foot.late) / (1 - foot.late);
    foot.air = air;
    // It lands ahead, so that the body passes over it at the middle of its rest.
    const ahead = isWalking ? spec.stride * ((1 - turn) * spec.air + (1 - spec.air) / 2) : 0;
    const to = onGround(add(homes[i], turned({ x: 0, y: 0, z: ahead }, walk.yaw)), pos.y);
    const soft = air * air * (3 - 2 * air);
    const over = along(foot.from, to, soft);
    foot.at = { ...over, y: over.y + Math.sin(Math.PI * air ** KICK) * spec.step };
  });
  return landed;
}

/** Share of the step of a leg at a moment of the cycle; null while its foot is on the ground. */
function airOf(phase: number, { turn }: LegSpec, { air }: GaitSpec): number | null {
  const at = (((phase - turn) % 1) + 1) % 1;
  return at < air ? at / air : null;
}

function land(foot: Foot, floorY: number): boolean {
  if (foot.air === null) return false;
  foot.air = null;
  foot.at = onGround(foot.at, floorY);
  return true;
}

const onGround = (at: Vec3, floorY: number): Vec3 => {
  const y = groundY({ ...at, y: floorY + LOOK_FROM_M });
  // Over an edge, the foot stays at the height of the others.
  return { ...at, y: Math.abs(y - floorY) > LOOK_FROM_M * 1.5 ? floorY : y };
};

const around = (turn: number): number => Math.atan2(Math.sin(turn), Math.cos(turn));
