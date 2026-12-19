import type { PocketAceEnemy } from '../pocket-ace.types';
import { stepHive } from './brains/hive';
import { stepPrism } from './brains/prism';
import { stepReactor } from './brains/reactor';
import { stepScissor } from './brains/scissor';
import { stepBloom, stepFan } from './brains/shooters';
import { stepMine, stepSower } from './brains/sower';
import { stepWarden } from './brains/warden';
import type { EnemyAction, EnemyView } from './bullet-patterns.types';
import { act } from './enemy-action';
import { ENTRY_S, homeIn, hover } from './flight';

/** Moves one enemy and returns what it does. Mutates the enemy. Pods and plates move with their boss instead. */
export function stepEnemy(enemy: PocketAceEnemy, view: EnemyView, dt: number): EnemyAction {
  enemy.ageS += dt;
  enemy.flashS = Math.max(0, enemy.flashS - dt);
  switch (enemy.kind) {
    case 'spark':
      homeIn(enemy, view.ship, dt);
      return act();
    case 'mine':
      return stepMine(enemy, view);
    case 'sower':
      return stepSower(enemy, dt);
  }
  hover(enemy, dt);
  if (enemy.ageS < ENTRY_S) return act();
  // A faster wave speeds up every clock of the enemy.
  return attack(enemy, view, dt * view.pace);
}

function attack(enemy: PocketAceEnemy, view: EnemyView, dt: number): EnemyAction {
  switch (enemy.kind) {
    case 'bloom':
      return stepBloom(enemy, view, dt);
    case 'fan':
      return stepFan(enemy, view, dt);
    case 'scissor':
      return stepScissor(enemy, view, dt);
    case 'warden':
      return stepWarden(enemy, view, dt);
    case 'hive':
      return stepHive(enemy, view, dt);
    case 'prism':
      return stepPrism(enemy, view, dt);
    case 'reactor':
      return stepReactor(enemy, view, dt);
    default:
      return act();
  }
}
