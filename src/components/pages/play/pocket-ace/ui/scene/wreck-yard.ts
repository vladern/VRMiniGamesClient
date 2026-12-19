import type { ThreeObject } from '../../../../../shared/aframe/three.types';
import { isBoss } from '../../domain/engine/is-boss';
import type { EnemyKind, Vec3 } from '../../domain/pocket-ace.types';
import { BOSS_WRECK_S, WRECK_S } from './animation.constants';
import type { BurstYard } from './burst-yard';
import type { DebrisSwarm } from './debris-swarm';
import type { ModelRig, RigPart } from './model-rig.types';
import { ENEMY_COLOR } from './pocket-ace-palette.constants';
import type { Wreck } from './wreck-yard.types';

const BLAST_EVERY_S = 0.18;

/** Breaks destroyed enemies into their own parts: petals, guns and rings fly off while the hull burns out. */
export class WreckYard {
  private wrecks: Wreck[] = [];
  private viewer: Vec3 = { x: 0, y: 1.6, z: 0 };

  /** `remove` takes a mesh out of the scene and frees it. */
  constructor(
    private readonly debris: DebrisSwarm,
    private readonly bursts: BurstYard,
    private readonly remove: (mesh: ThreeObject) => void
  ) {}

  add(mesh: ThreeObject, rig: ModelRig, kind: EnemyKind): void {
    const isBig = isBoss(kind);
    this.debris.throwFrom(mesh.position, ENEMY_COLOR[kind], isBig ? 70 : 18, isBig ? 2.2 : 1);
    this.wrecks.push({ mesh, rig, kind, lifeS: isBig ? BOSS_WRECK_S : WRECK_S, ageS: 0, nextBlastS: BLAST_EVERY_S });
  }

  draw(dt: number, viewer: Vec3): void {
    this.viewer = viewer;
    this.wrecks = this.wrecks.filter((wreck) => {
      wreck.ageS += dt;
      if (wreck.ageS < wreck.lifeS) {
        this.fallApart(wreck, wreck.ageS / wreck.lifeS, dt);
        return true;
      }
      if (isBoss(wreck.kind)) this.blast(wreck.mesh.position, 5, wreck.kind);
      this.remove(wreck.mesh);
      return false;
    });
  }

  private fallApart(wreck: Wreck, t: number, dt: number): void {
    const { mesh, rig, kind } = wreck;
    const pace = dt / wreck.lifeS;
    [...rig.petal, ...rig.gun].forEach((part, i) => this.throwPart(part, i, pace));
    for (const { node } of rig.ring) {
      node.rotateX(pace * 1.2);
      node.scale.setScalar(1 + t * 0.35);
    }
    mesh.rotateX(pace * 1.5);
    mesh.rotateZ(pace * 2);
    mesh.position.y -= pace * 0.25 * t;
    mesh.scale.setScalar(isBoss(kind) ? 1 : Math.max(0.01, 1 - t ** 3));
    const material = mesh.material ?? mesh.userData['material'];
    // White hot at first, then it goes dark.
    material.emissiveIntensity = 4 * (1 - t);
    if (mesh.userData['isModel']) material.color.setScalar(Math.max(0.15, 5 * (1 - t * 3)));
    if (isBoss(kind) && wreck.ageS > wreck.nextBlastS) this.blastNearby(wreck);
  }

  private throwPart({ node, restPosition }: RigPart, index: number, pace: number): void {
    node.position.addScaledVector(restPosition, pace * 4);
    node.rotateX(pace * (4 + index));
    node.rotateZ(pace * 5);
  }

  /** Small explosions all over the boss while it breaks. */
  private blastNearby(wreck: Wreck): void {
    wreck.nextBlastS += BLAST_EVERY_S;
    const { x, y, z } = wreck.mesh.position;
    const near = () => (Math.random() - 0.5) * 0.8;
    this.blast({ x: x + near(), y: y + near(), z: z + near() / 2 }, 1.4, wreck.kind);
  }

  private blast(at: Vec3, size: number, kind: EnemyKind): void {
    this.debris.throwFrom(at, ENEMY_COLOR[kind], Math.round(12 * size), Math.min(2.5, size));
    this.bursts.add(at, size, this.viewer);
  }
}
