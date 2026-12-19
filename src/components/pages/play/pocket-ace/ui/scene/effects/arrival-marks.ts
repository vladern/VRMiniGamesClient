import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { ARRIVAL_S } from '../../../domain/pocket-ace.constants';
import type { PocketAceArrival, Vec3 } from '../../../domain/pocket-ace.types';
import { ENEMY_COLOR } from '../pocket-ace-palette.constants';
import { glowMaterial } from './glow-material';
import { Instances } from './instances';

/** A ring that closes where an enemy is about to come in. */
export class ArrivalMarks {
  private readonly rings: Instances;

  constructor(T: Three) {
    this.rings = new Instances(T, new T.RingGeometry(0.82, 1, 6), glowMaterial(T), 48);
  }

  get mesh(): ThreeObject {
    return this.rings.mesh;
  }

  draw(arrivals: readonly PocketAceArrival[], head: Vec3): void {
    const { dummy } = this.rings;
    this.rings.begin();
    for (const { pos, kind, inS } of arrivals) {
      const t = Math.min(1, Math.max(0, 1 - inS / ARRIVAL_S));
      for (const part of [1, 0.55]) {
        dummy.position.set(pos.x, pos.y, pos.z);
        dummy.lookAt(head.x, head.y, head.z);
        dummy.rotateZ(t * 2 * part);
        dummy.scale.setScalar(0.04 + (1 - t) * 0.34 * part);
        this.rings.push(ENEMY_COLOR[kind], 0.3 + t * 0.9);
      }
    }
    this.rings.end();
  }
}
