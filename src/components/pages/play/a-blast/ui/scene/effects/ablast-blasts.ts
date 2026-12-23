import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { BlastField } from '../../../../../../shared/effects/blast-field';
import type { AblastExplosion } from '../../../domain/ablast.types';
import type { WreckSource } from './ablast-blasts.types';
import { WreckYard } from './wreck-yard';

/** An enemy that vanished this close to a new explosion was destroyed by it. */
const WRECK_REACH_M = 0.8;
/** Smaller ones are sparks on a shield or a shot that was stopped, not a destroyed machine. */
const MIN_WRECK_SCALE = 0.6;

/** Explosions of the game: fire and sparks for each one, and the broken body of the enemy it destroyed. */
export class AblastBlasts {
  private readonly field: BlastField;
  private readonly yard: WreckYard;
  private lastId = -1;

  constructor(T: Three, private readonly world: ThreeObject, private readonly isCalm: boolean) {
    this.field = new BlastField(T);
    this.yard = new WreckYard(T);
    world.add(this.field.group, this.yard.group);
  }

  update(explosions: readonly AblastExplosion[], dt: number): void {
    for (const { id, x, y, z, color, scale } of explosions) {
      if (id <= this.lastId) continue;
      this.lastId = id;
      const isSmall = scale < MIN_WRECK_SCALE;
      const thrown = this.isCalm ? { sparks: 0, chunks: 0 } : isSmall ? { sparks: 9, chunks: 0 } : {};
      this.field.add({ x, y, z, color, size: scale, ...thrown });
    }
    this.field.update(dt);
    this.yard.update(dt);
  }

  /** Breaks the body of an enemy that has left the game, when an explosion took it. */
  wreck(view: WreckSource, explosions: readonly AblastExplosion[]): void {
    const at = view.enemyPosition();
    const isDestroyed = explosions.some(
      (e) => e.scale >= MIN_WRECK_SCALE && Math.hypot(e.x - at.x, e.y - at.y, e.z - at.z) < WRECK_REACH_M
    );
    if (!isDestroyed || this.isCalm) return;
    const rig = view.release();
    if (rig) this.yard.add(rig.model, () => rig.dispose());
  }

  dispose(): void {
    this.world.remove(this.field.group, this.yard.group);
    this.yard.dispose();
    this.field.dispose();
  }
}
