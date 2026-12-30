import type { PocketAceEnemy } from '../../pocket-ace.types';
import { ring } from '../bullet-patterns';
import type { BulletLaunch, EnemyView } from '../bullet-patterns.types';
import { countdown } from './countdown';

const EVERY_S = 0.14;
const TURN_RAD = (23 * Math.PI) / 180;

/** `arms` streams of bullets that wind around the line to the ship, closer and farther in turns. */
export function spiral(enemy: PocketAceEnemy, { ship }: EnemyView, dt: number, arms = 2): BulletLaunch[] {
  if (!countdown(enemy, 'callS', EVERY_S, dt)) return [];
  enemy.spin += TURN_RAD;
  const spread = 0.19 + 0.19 * Math.sin(enemy.ageS * 2.1);
  return ring(enemy.pos, ship, arms, 0.95, enemy.spin, 0.03, spread);
}
