import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { LASER_R } from '../../../domain/pocket-ace.constants';
import type { PocketAceLaser } from '../../../domain/pocket-ace.types';
import { PALETTE } from '../pocket-ace-palette.constants';
import { glowMaterial } from './glow-material';
import { Instances } from './instances';

const MAX_PARTS = 48;

/** The lasers: a thin blinking line while they warn, then a white core inside a red glow. */
export class LaserBeams {
  private readonly beams: Instances;
  private readonly up: ThreeObject;
  private readonly along: ThreeObject;

  constructor(T: Three) {
    this.beams = new Instances(T, new T.CylinderGeometry(1, 1, 1, 8, 1, true), glowMaterial(T), MAX_PARTS);
    this.up = new T.Vector3(0, 1, 0);
    this.along = new T.Vector3();
  }

  get mesh(): ThreeObject {
    return this.beams.mesh;
  }

  draw(lasers: readonly PocketAceLaser[], nowS: number): void {
    this.beams.begin();
    for (const laser of lasers) {
      if (laser.isWarning) {
        this.add(laser, 0.0025, 0.65 + Math.sin(nowS * 18) * 0.35);
        continue;
      }
      const throb = 1 + Math.sin(nowS * 50) * 0.12;
      this.add(laser, LASER_R * 2 * throb, 0.45);
      this.add(laser, LASER_R * 0.8, 1, '#ffffff');
    }
    this.beams.end();
  }

  private add({ from, to }: PocketAceLaser, radius: number, light: number, color: string = PALETTE.laser): void {
    const { dummy } = this.beams;
    this.along.set(to.x - from.x, to.y - from.y, to.z - from.z);
    const length = this.along.length();
    dummy.position.set((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
    dummy.quaternion.setFromUnitVectors(this.up, this.along.divideScalar(Math.max(length, 1e-4)));
    dummy.scale.set(radius, length, radius);
    this.beams.push(color, light);
  }
}
