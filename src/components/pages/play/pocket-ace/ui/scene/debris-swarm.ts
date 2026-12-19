import type { Three, ThreeObject } from '../../../../../shared/aframe/three.types';
import type { Vec3 } from '../../domain/pocket-ace.types';
import type { Chip } from './debris-swarm.types';

const MAX_CHIPS = 240;
/** Share of their speed the chips lose each second. */
const DRAG = 2.5;

/** Glowing chips thrown by explosions, drawn in a single call. */
export class DebrisSwarm {
  readonly mesh: ThreeObject;
  private readonly dummy: ThreeObject;
  private readonly color: ThreeObject;
  private chips: Chip[] = [];

  constructor(T: Three) {
    this.mesh = new T.InstancedMesh(new T.TetrahedronGeometry(1, 0), new T.MeshBasicMaterial({ toneMapped: false }), MAX_CHIPS);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.dummy = new T.Object3D();
    this.color = new T.Color();
  }

  /** Throws `count` chips in every direction. `power` scales their size and speed. */
  throwFrom(at: Vec3, color: string, count: number, power = 1): void {
    for (let i = 0; i < count && this.chips.length < MAX_CHIPS; i++) {
      const up = Math.random() * 2 - 1;
      const turn = Math.random() * Math.PI * 2;
      const flat = Math.sqrt(1 - up * up);
      const speed = (0.4 + Math.random() * 1.2) * power;
      this.chips.push({
        pos: { ...at },
        vel: { x: Math.cos(turn) * flat * speed, y: up * speed, z: Math.sin(turn) * flat * speed },
        size: (0.008 + Math.random() * 0.018) * power,
        spin: (Math.random() - 0.5) * 20,
        lifeS: 0.4 + Math.random() * 0.5,
        // A few white ones make it sparkle.
        color: Math.random() < 0.3 ? '#ffffff' : color,
        ageS: 0,
      });
    }
  }

  draw(dt: number): void {
    const slow = Math.exp(-DRAG * dt);
    this.chips = this.chips.filter((chip) => (chip.ageS += dt) < chip.lifeS);
    this.chips.forEach((chip, i) => {
      const { pos, vel } = chip;
      pos.x += vel.x * dt;
      pos.y += vel.y * dt;
      pos.z += vel.z * dt;
      vel.x *= slow;
      vel.y *= slow;
      vel.z *= slow;
      this.dummy.position.set(pos.x, pos.y, pos.z);
      this.dummy.rotation.set(chip.spin * chip.ageS, chip.spin * chip.ageS * 0.7, 0);
      this.dummy.scale.setScalar(chip.size * (1 - chip.ageS / chip.lifeS));
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.color.set(chip.color));
    });
    this.mesh.count = this.chips.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
