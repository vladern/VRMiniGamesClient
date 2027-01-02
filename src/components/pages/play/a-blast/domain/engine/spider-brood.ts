import type { AblastBroodAttack } from '../ablast-bosses.types';
import type { AblastEnemy, AblastSpiderType } from '../ablast.types';
import type { AblastWorld } from './ablast-world';
import { aimFrame } from './enemy-fire';
import { spawnEnemy } from './enemy-spawner';

/** More than this would bury the fight. */
const MAX_BROOD = 7;
const MAX_NURSES = 2;
/** Height the threads hang from, above the view. */
const CEILING = 7;
const NET_SPEED = 2.9;
const PAIR_HALF_WIDTH = 1.6;
const SPIDER_OF: Record<AblastBroodAttack, AblastSpiderType> = {
  hoppers: 'hopper',
  weavers: 'weaver',
  bombs: 'bomb',
  spitters: 'spitter',
  nurses: 'nurse',
};
const HOPPER_X = [-2.6, 2.6, 0.2, -4.6, 4.6];

/** Brings up to `n` spiders. Returns false when there was no room for any. */
export function hatch(world: AblastWorld, mother: AblastEnemy, attack: AblastBroodAttack, n: number): boolean {
  const type = SPIDER_OF[attack];
  const brood = world.state.enemies.filter(({ orbitOf }) => orbitOf === mother.id);
  const room = Math.min(n, MAX_BROOD - brood.length);
  // Weavers only come in pairs.
  if (room < (type === 'weaver' ? 2 : 1)) return false;
  if (type === 'nurse') {
    // Only a few in the whole fight, so that a slow player can always win.
    if ((mother.nurses ?? 0) >= MAX_NURSES || brood.some((e) => e.type === 'nurse')) return false;
    mother.nurses = (mother.nurses ?? 0) + 1;
  }
  const born = Array.from({ length: room }, (_, k) => place(spawnEnemy(world, type), mother, k));
  if (type === 'weaver') {
    born[0].linkTo = born[1].id;
    born[1].linkTo = born[0].id;
  }
  world.state.waveEnemiesLeft += born.length;
  return true;
}

/** A web that flies at the head and opens on the way. */
export function throwNet(world: AblastWorld, mother: AblastEnemy): void {
  const net = spawnEnemy(world, 'web');
  const { f, len } = aimFrame(world, mother);
  const speed = NET_SPEED * world.wave.shotSpeed;
  Object.assign(net, { x: mother.x, y: mother.y, z: mother.z + 1, baseY: mother.y });
  net.dive = { x: f.x * speed, y: f.y * speed, z: f.z * speed };
  net.shootTimer = len / speed + 0.5;
  world.state.waveEnemiesLeft++;
}

function place(spider: AblastEnemy, mother: AblastEnemy, k: number): AblastEnemy {
  const side = (k + mother.attackIndex!) % 2 === 0 ? -1 : 1;
  spider.orbitOf = mother.id;
  spider.shootTimer = spider.shootInterval;
  if (spider.type === 'bomb' || spider.type === 'nurse') {
    // They climb out of their mother and stay on her.
    const offset = spider.type === 'bomb' ? { baseX: side * 1.9, baseY: -0.9 } : { baseX: side * 1.7, baseY: 0.7 };
    return Object.assign(spider, offset, { x: mother.x, y: mother.y, z: mother.z + 0.4 });
  }
  const spot = spotOf(spider, side, k);
  spider.shootTimer += spider.type === 'hopper' ? k * 0.35 : 0;
  return Object.assign(spider, spot, { x: spot.baseX, y: CEILING });
}

/** Where it hangs. */
function spotOf({ type, id }: AblastEnemy, side: number, k: number): Pick<AblastEnemy, 'baseX' | 'baseY' | 'z'> {
  const spread = ((id * 37) % 10) / 10 - 0.5;
  if (type === 'weaver') return { baseX: k === 0 ? -PAIR_HALF_WIDTH : PAIR_HALF_WIDTH, baseY: 1.9, z: -7 };
  if (type === 'spitter') return { baseX: side * 3.4, baseY: 2.9 + spread * 0.4, z: -6.6 };
  return { baseX: HOPPER_X[k % HOPPER_X.length] + spread, baseY: 2.2 + (k % 2) * 0.4, z: -5.8 + Math.max(0, k - 2) * 0.5 };
}
