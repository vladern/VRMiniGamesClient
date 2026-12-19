import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import type { PocketAceState, Vec3 } from '../../../domain/pocket-ace.types';
import { ENEMY_COLOR, PALETTE } from '../pocket-ace-palette.constants';
import { glowMaterial } from './glow-material';
import { Instances } from './instances';

const POINTS = 9;
const SAMPLE_S = 0.028;
const SHIP = 0;

/** Light left behind by the ship and the sparks. */
export class Trails {
  private readonly links: Instances;
  private readonly paths = new Map<number, Vec3[]>();
  private readonly forward: ThreeObject;
  private readonly along: ThreeObject;
  private waitS = 0;

  constructor(T: Three) {
    this.links = new Instances(T, new T.BoxGeometry(1, 1, 1), glowMaterial(T), 400);
    this.forward = new T.Vector3(0, 0, 1);
    this.along = new T.Vector3();
  }

  get mesh(): ThreeObject {
    return this.links.mesh;
  }

  draw({ ship, enemies, status }: PocketAceState, dt: number): void {
    this.waitS -= dt;
    const isSample = this.waitS <= 0;
    if (isSample) this.waitS = SAMPLE_S;
    const alive = new Set<number>();
    this.links.begin();
    if (status !== 'gameover') {
      alive.add(SHIP);
      this.follow(SHIP, ship.pos, isSample, PALETTE.shipGlow, 0.007, 0.3);
    }
    for (const { id, kind, pos } of enemies) {
      if (kind !== 'spark') continue;
      alive.add(id);
      this.follow(id, pos, isSample, ENEMY_COLOR.spark, 0.022, 0.7);
    }
    for (const id of this.paths.keys()) if (!alive.has(id)) this.paths.delete(id);
    this.links.end();
  }

  private follow(id: number, pos: Vec3, isSample: boolean, color: string, width: number, light: number): void {
    const path = this.paths.get(id) ?? [];
    this.paths.set(id, path);
    if (isSample) path.unshift({ ...pos });
    path.length = Math.min(path.length, POINTS);
    let from = pos;
    path.forEach((to, i) => {
      const left = 1 - i / POINTS;
      this.link(from, to, width * left, color, light * left);
      from = to;
    });
  }

  private link(from: Vec3, to: Vec3, width: number, color: string, light: number): void {
    const { dummy } = this.links;
    this.along.set(to.x - from.x, to.y - from.y, to.z - from.z);
    const length = this.along.length();
    if (length < 0.002) return;
    dummy.position.set((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
    dummy.quaternion.setFromUnitVectors(this.forward, this.along.divideScalar(length));
    dummy.scale.set(width, width, length);
    this.links.push(color, light);
  }
}
