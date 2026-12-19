import type { PocketAceEnemy } from '../../pocket-ace.types';
import { ring } from '../bullet-patterns';
import type { EnemyAction, EnemyView } from '../bullet-patterns.types';
import { act } from '../enemy-action';
import { ENTRY_S, moveTo } from '../flight';
import { lerp } from '../vec';
import { countdown } from './countdown';

const DEG = Math.PI / 180;
/** It crosses in front of the player on an arc, this far away, from edge to edge. */
const ARC_R = 0.98;
const ARC_EDGE_RAD = 65 * DEG;
const ARC_SPEED = 22 * DEG;
const LAY_EVERY_S = 0.7;
const MINE_LIFE_S = 6;

/** Crosses the room back and forth, leaving a line of mines. Here `orbit` is its angle and `spin` its direction. */
export function stepSower(enemy: PocketAceEnemy, dt: number): EnemyAction {
  enemy.orbit += enemy.spin * ARC_SPEED * dt;
  if (Math.abs(enemy.orbit) > ARC_EDGE_RAD) enemy.spin = -Math.sign(enemy.orbit);
  const wave = Math.sin(enemy.ageS * 1.3) * 0.18;
  const arc = { x: Math.sin(enemy.orbit) * ARC_R, y: enemy.anchor.y + wave, z: -Math.cos(enemy.orbit) * ARC_R };
  const arrived = Math.min(1, enemy.ageS / ENTRY_S);
  moveTo(enemy, lerp(enemy.from, arc, 1 - (1 - arrived) ** 2), dt);
  if (arrived < 1 || !countdown(enemy, 'callS', LAY_EVERY_S, dt)) return act();
  return act([], { spawns: [{ kind: 'mine', pos: { ...enemy.pos } }] });
}

/** Waits in place and then bursts into a loose ring of bullets towards the ship. */
export function stepMine(enemy: PocketAceEnemy, { ship }: EnemyView): EnemyAction {
  // The view warns with the same clock the other enemies use.
  enemy.fireS = MINE_LIFE_S - enemy.ageS;
  if (enemy.fireS > 0) return act();
  return act(ring(enemy.pos, ship, 6, 0.8, enemy.spin, 0.03, 0.4), { isSpent: true });
}
