import { bossSpec } from '../ablast-bosses';
import type { AblastEnemy, AblastEvent } from '../ablast.types';
import type { AblastWorld } from './ablast-world';
import { spawnShieldNodes } from './enemy-spawner';

/** Seconds from closing to the first attack, and from opening to the next one. */
const CLOSED_PAUSE_S = 1;
const OPEN_PAUSE_S = 1.1;

export function isOpen(boss: AblastEnemy): boolean {
  return (boss.openFor ?? 0) > 0;
}

/** Counts down the opening of a boss. The Warden opens as soon as its last node breaks. */
export function updateArmor(world: AblastWorld, boss: AblastEnemy, dt: number, events: AblastEvent[]): void {
  if (isOpen(boss)) {
    boss.openFor = boss.openFor! - dt;
    if (!isOpen(boss)) closeArmor(world, boss, events);
  } else if (bossSpec(boss.type)!.guard === 'nodes' && !hasEscort(world, boss)) {
    openArmor(boss, events);
  }
  boss.invulnerable = !isOpen(boss);
}

/** Only now does it lose life, and only up to its share of this opening. */
export function openArmor(boss: AblastEnemy, events: AblastEvent[], seconds = bossSpec(boss.type)!.openS): void {
  const spec = bossSpec(boss.type)!;
  boss.openFor = seconds;
  boss.closeAt = boss.hp - boss.maxHp / spec.openings;
  boss.volley = 0;
  // Without an attack for this moment, it stays stunned until it closes.
  boss.shootTimer = spec.openAttack ? OPEN_PAUSE_S : seconds + CLOSED_PAUSE_S;
  boss.invulnerable = false;
  events.push({ type: 'boss-open', enemyType: boss.type });
}

/** Its attacks go on where they were, so that opening it early never skips any. */
export function closeArmor(world: AblastWorld, boss: AblastEnemy, events: AblastEvent[]): void {
  const spec = bossSpec(boss.type)!;
  boss.openFor = 0;
  boss.invulnerable = true;
  boss.volley = 0;
  boss.shootTimer = CLOSED_PAUSE_S;
  if (spec.guard === 'nodes') spawnShieldNodes(world, boss, spec.nodes + (boss.bossPhase ?? 0));
  events.push({ type: 'boss-close', enemyType: boss.type });
}

/** Whether what protects it is still alive: the nodes of the Warden, the spiders of the Hive Mother. */
export function hasEscort(world: AblastWorld, boss: AblastEnemy): boolean {
  return world.state.enemies.some(({ orbitOf }) => orbitOf === boss.id);
}
