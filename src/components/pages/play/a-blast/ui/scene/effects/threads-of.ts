import type { AblastEnemy } from '../../../domain/ablast.types';
import type { Thread } from './spider-threads.types';

/** Where the threads are tied, above the view. */
const CEILING = 9;
/** The belly is above the center of a hanging spider. */
const TIE = 0.3;
const HANGS: ReadonlySet<AblastEnemy['type']> = new Set(['hopper', 'weaver', 'spitter']);

/** Every thread of this moment: silk to hang from, the laser of a pair of weavers and the medicine of a nurse. */
export function threadsOf(enemies: readonly AblastEnemy[]): Thread[] {
  return enemies.flatMap((enemy): Thread[] => {
    const { x, y, z, type, dive } = enemy;
    const threads: Thread[] = [];
    if (HANGS.has(type) && !dive) threads.push({ kind: 'silk', from: { x, y: y + TIE, z }, to: { x, y: CEILING, z } });
    const partner = enemy.linkTo !== undefined && enemies.find(({ id }) => id === enemy.linkTo);
    // Once per pair.
    if (partner && enemy.id < partner.id) {
      threads.push({ kind: dive ? 'laser' : 'silk', from: { x, y, z }, to: { x: partner.x, y: partner.y, z: partner.z } });
    }
    const mother = type === 'nurse' && !dive && enemies.find(({ id }) => id === enemy.orbitOf);
    if (mother) threads.push({ kind: 'medicine', from: { x, y, z }, to: { x: mother.x, y: mother.y + 0.3, z: mother.z } });
    return threads;
  });
}
