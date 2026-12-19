import { describe, expect, it } from 'vitest';
import { ARENA_CENTER, ARENA_R, BOSS_PARTS, ENEMY_STATS } from '../pocket-ace.constants';
import type { Vec3 } from '../pocket-ace.types';
import { seededRandom } from './rng';
import { BOSS_ANCHOR, BOSS_START, anchorPoint, spawnPoint } from './spawn-points';
import { distance } from './vec';

const toCenter = (pos: Vec3) => distance(pos, ARENA_CENTER);

describe('spawn points', () => {
  it('keeps every enemy inside the dome', () => {
    const rng = seededRandom(7);
    for (let i = 0; i < 500; i++) {
      expect(toCenter(spawnPoint(rng))).toBeLessThan(ARENA_R);
      expect(toCenter(anchorPoint(rng)) + ENEMY_STATS.warden.radius).toBeLessThan(ARENA_R);
    }
  });

  it('leaves room for a boss and the pods around it', () => {
    const { ringR } = BOSS_PARTS.hive ?? { ringR: NaN };
    const top = { ...BOSS_ANCHOR, y: BOSS_ANCHOR.y + ringR + ENEMY_STATS.pod.radius };
    expect(toCenter(top)).toBeLessThan(ARENA_R);
    expect(toCenter(BOSS_START)).toBeLessThan(ARENA_R);
  });
});
