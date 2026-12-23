import { ATTACK_Z, BLOW_EVERY_S, PORTAL_Z, RAIDERS, STREET_HALF, STREET_Y } from '../volt-bow.constants';
import type { Raider, RaiderKind } from '../volt-bow.types';

/** Room that each raider keeps to the one ahead of it. */
const ROOM_M = 1.05;

export function newRaider(id: number, kind: RaiderKind, lane: number, rush: number): Raider {
  const { hp, speed } = RAIDERS[kind];
  const pos = { x: lane * 0.55, y: STREET_Y, z: PORTAL_Z };
  return { id, kind, pos, hp, speed: speed * rush, lane, walked: 0, isAttacking: false, blowS: BLOW_EVERY_S * 0.6, hurtS: 9 };
}

/** Moves everyone one step. Returns the ones that hit the barrier now. */
export function march(raiders: Raider[], dt: number): Raider[] {
  const blows: Raider[] = [];
  // The first ones go first, so that the rest can queue behind them.
  const inOrder = [...raiders].sort((a, b) => b.pos.z - a.pos.z);
  inOrder.forEach((raider, i) => {
    raider.hurtS += dt;
    const stopZ = inOrder.slice(0, i).reduce((stop, { pos, kind }) => {
      const wide = RAIDERS[kind].body.r + RAIDERS[raider.kind].body.r + 0.1;
      return Math.abs(pos.x - raider.pos.x) < wide ? Math.min(stop, pos.z - ROOM_M) : stop;
    }, ATTACK_Z);
    const step = Math.max(0, Math.min(raider.speed * dt, stopZ - raider.pos.z));
    raider.pos.z += step;
    raider.walked += step;
    // They come out of the tunnel together and spread over the street.
    const target = Math.max(-STREET_HALF + 0.6, Math.min(STREET_HALF - 0.6, raider.lane));
    raider.pos.x += (target - raider.pos.x) * Math.min(1, dt * 0.5);
    raider.isAttacking = raider.pos.z >= ATTACK_Z - 0.02;
    if (!raider.isAttacking) return;
    raider.blowS -= dt;
    if (raider.blowS > 0) return;
    raider.blowS += BLOW_EVERY_S;
    blows.push(raider);
  });
  return blows;
}
