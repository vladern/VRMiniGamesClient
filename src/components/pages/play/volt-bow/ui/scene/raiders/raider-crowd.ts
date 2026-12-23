import type { ModelLibrary } from '../../../../../../shared/aframe/model-library';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { InstancePool } from '../../../../../../shared/effects/instance-pool';
import { groundY } from '../../../domain/engine/ground';
import { RAIDERS } from '../../../domain/volt-bow.constants';
import type { Raider, RaiderKind, VoltBowEvent } from '../../../domain/volt-bow.types';
import { RAIDER_MODELS } from '../models.constants';
import { raiderPose } from './raider-pose';
import type { RaiderPart } from './raider-pose.types';
import type { Wreck } from './wreck.types';

const KINDS: readonly RaiderKind[] = ['grunt', 'guard', 'brute'];
/** Robots in the yard plus the ones still falling apart. */
const MAX_OF_A_KIND = 30;
const WRECK_S = 1.7;
const GRAVITY = 9;
/** Half of a piece that lies on the ground. */
const THICK_M = 0.12;
const FLASH_POWER = 5;
const METAL_POWER = 1;
const EYES_POWER = 2.6;

/** Every robot of the yard: one draw call for each part of each kind. */
export class RaiderCrowd {
  readonly group: ThreeObject;
  private readonly pools = new Map<RaiderKind, Map<RaiderPart, { pool: InstancePool; joint: ThreeObject }>>();
  private readonly last = new Map<number, Raider>();
  private wrecks: Wreck[] = [];
  private readonly root: ThreeObject;
  private readonly limb: ThreeObject;

  constructor(
    private readonly T: Three,
    private readonly library: ModelLibrary
  ) {
    this.group = new T.Group();
    this.root = new T.Object3D();
    this.limb = new T.Object3D();
    this.root.add(this.limb);
    this.root.rotation.order = 'YXZ';
  }

  /** Throws the pieces of the robots that went down. */
  react(events: readonly VoltBowEvent[]): void {
    for (const event of events) {
      const raider = event.raider && this.last.get(event.raider.id);
      if (event.type !== 'raider-down' || !raider) continue;
      this.last.delete(raider.id);
      this.breakUp(raider, event);
    }
  }

  draw(raiders: readonly Raider[], dt: number): void {
    for (const kind of KINDS) if (!this.pools.has(kind)) this.load(kind);
    this.eachPool((pool) => pool.begin());
    this.last.clear();
    for (const raider of raiders) {
      this.last.set(raider.id, { ...raider, pos: { ...raider.pos } });
      const { flash } = raiderPose(raider);
      this.eachPart(raider, (part) => this.place(raider.kind, part, METAL_POWER + flash * FLASH_POWER));
    }
    for (const wreck of this.wrecks) this.fall(wreck, dt);
    this.wrecks = this.wrecks.filter(({ ageS }) => ageS < WRECK_S);
    this.eachPool((pool) => pool.end());
  }

  dispose(): void {
    this.eachPool((pool) => pool.dispose());
  }

  private load(kind: RaiderKind): void {
    const model = this.library.copy(RAIDER_MODELS[kind]);
    if (!model) return;
    for (const material of model.userData['materials']) material.emissiveIntensity = EYES_POWER;
    const parts = new Map<RaiderPart, { pool: InstancePool; joint: ThreeObject }>();
    model.traverse((node: ThreeObject) => {
      if (!node.isMesh) return;
      const pool = new InstancePool(this.T, node.geometry, node.material, MAX_OF_A_KIND);
      parts.set(node.name, { pool, joint: node.position });
      this.group.add(pool.mesh);
    });
    this.pools.set(kind, parts);
  }

  private eachPool(act: (pool: InstancePool) => void): void {
    for (const parts of this.pools.values()) for (const { pool } of parts.values()) act(pool);
  }

  /** Puts `limb` where each part of the robot goes. */
  private eachPart(raider: Raider, act: (part: RaiderPart) => void): void {
    const parts = this.pools.get(raider.kind);
    if (!parts) return;
    const { lift, lean, roll, turns, eyeTurn } = raiderPose(raider);
    const { root, limb } = this;
    root.position.set(raider.pos.x, raider.pos.y + lift, raider.pos.z);
    root.rotation.set(lean, raider.yaw, roll);
    for (const [part, { joint }] of parts) {
      limb.position.copy(joint);
      limb.rotation.set(turns[part], part === 'eye' ? eyeTurn : 0, 0);
      root.updateMatrixWorld(true);
      act(part);
    }
  }

  private place(kind: RaiderKind, part: RaiderPart, power: number): void {
    const pool = this.pools.get(kind)!.get(part)!.pool;
    const { next } = pool;
    this.limb.matrixWorld.decompose(next.position, next.quaternion, next.scale);
    pool.push('#ffffff', power);
  }

  private breakUp(raider: Raider, { dir, isEyeHit }: VoltBowEvent): void {
    const push = dir ?? { x: 0, y: 0, z: -1 };
    this.eachPart(raider, (part) => {
      const at = new this.T.Object3D();
      this.limb.matrixWorld.decompose(at.position, at.quaternion, at.scale);
      const isBall = part === 'eye';
      const kick = isBall && isEyeHit ? 7 : 2.6;
      this.wrecks.push({
        kind: raider.kind,
        part,
        at,
        speed: {
          x: push.x * kick + (Math.random() - 0.5) * 3 + (at.position.x - raider.pos.x) * 4,
          y: 1.4 + Math.random() * 2.2 + (isBall ? 2 : 0),
          z: push.z * kick + (Math.random() - 0.5) * 2,
        },
        spin: { x: (Math.random() - 0.5) * 14, y: (Math.random() - 0.5) * 8, z: (Math.random() - 0.5) * 14 },
        ageS: 0,
      });
    });
  }

  private fall(wreck: Wreck, dt: number): void {
    const { kind, part, at, speed, spin } = wreck;
    wreck.ageS += dt;
    speed.y -= GRAVITY * dt;
    at.position.x += speed.x * dt;
    at.position.y += speed.y * dt;
    at.position.z += speed.z * dt;
    at.rotateX(spin.x * dt);
    at.rotateZ(spin.z * dt);
    const restY = groundY(at.position) + (part === 'eye' ? RAIDERS[kind].ball.r : THICK_M);
    if (at.position.y < restY && speed.y < 0) {
      at.position.y = restY;
      speed.y *= -0.35;
      for (const way of [speed, spin]) {
        way.x *= 0.5;
        way.z *= 0.5;
      }
    }
    const pool = this.pools.get(kind)!.get(part)!.pool;
    pool.next.position.copy(at.position);
    pool.next.quaternion.copy(at.quaternion);
    pool.next.scale.setScalar(Math.min(1, (WRECK_S - wreck.ageS) * 3));
    pool.push('#ffffff', METAL_POWER);
  }
}
