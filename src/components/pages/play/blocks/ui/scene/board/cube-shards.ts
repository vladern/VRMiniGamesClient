import { burstDirection, throwPath } from '../../../../../../shared/effects/throw-path';
import type { InstancePool } from '../../../../../../shared/effects/instance-pool';
import { VR_CELL } from '../tetris-scene.constants';
import type { Shard } from './shard.types';

const PER_CUBE = 5;
const GRAVITY = 5.5;
export const MAX_SHARDS = 12 * 3 * PER_CUBE;

/** Small cubes that fly off when a row bursts. They are drawn in the pool of the board. */
export class CubeShards {
  private shards: Shard[] = [];
  private nowS = 0;
  private made = 0;

  burst(x: number, y: number, z: number, color: string): void {
    for (let i = 0; i < PER_CUBE; i++) {
      const [dx, dy, dz] = burstDirection(i, PER_CUBE, ++this.made * 1.7);
      const vary = 0.6 + ((this.made * 7919) % 100) / 125;
      this.shards.push({
        color,
        bornS: this.nowS,
        lifeS: 0.55 + vary * 0.45,
        from: [x + dx * VR_CELL * 0.3, y + dy * VR_CELL * 0.3, z + 0.05],
        // Mostly towards the player: the wall of the board is behind.
        speed: [dx * 2.2 * vary + x * 0.5, dy * 1.8 * vary + 1.3, (Math.abs(dz) * 2.6 + 0.9) * vary],
        size: VR_CELL * (0.2 + 0.22 * ((vary * 3.7) % 1)),
        spin: 5 + vary * 8,
      });
    }
    if (this.shards.length > MAX_SHARDS) this.shards.splice(0, this.shards.length - MAX_SHARDS);
  }

  draw(pool: InstancePool, dt: number): void {
    this.nowS += dt;
    this.shards = this.shards.filter((s) => this.nowS - s.bornS < s.lifeS);
    for (const shard of this.shards) {
      const ageS = this.nowS - shard.bornS;
      const t = ageS / shard.lifeS;
      const { next } = pool;
      next.position.set(...throwPath(shard, ageS, GRAVITY));
      next.rotation.set(ageS * shard.spin, ageS * shard.spin * 0.7, shard.spin);
      next.scale.setScalar(shard.size * Math.min(1, (1 - t) * 2.5));
      pool.push(shard.color, 1, [Math.max(0, 0.9 - t * 6), shard.spin, 0, 1]);
    }
  }

  clear(): void {
    this.shards = [];
  }
}
