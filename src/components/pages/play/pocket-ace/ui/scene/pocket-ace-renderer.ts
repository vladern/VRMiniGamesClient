import type { Three, ThreeObject } from '../../../../../shared/aframe/three.types';
import { OVERDRIVE_LENGTH, OVERDRIVE_S } from '../../domain/pocket-ace.constants';
import type { PocketAceEnemy, PocketAceEvent, PocketAceState, Vec3 } from '../../domain/pocket-ace.types';
import { prefersReducedMotion } from '../../../../../../shared/utils/prefers-reduced-motion';
import { BurstYard } from './burst-yard';
import { DebrisSwarm } from './debris-swarm';
import { popIn } from './easing';
import { EnemyAnimator } from './enemy-animator';
import { aimEnemy, lightEnemy } from './enemy-look';
import { FlameSwarm } from './flame-swarm';
import { buildArena, buildBeam, buildBossBar, buildEnemy, buildModelSwarm, buildShip, buildSwarm } from './pocket-ace-meshes';
import { PocketAceModels } from './pocket-ace-models';
import { ENEMY_COLOR, PALETTE } from './pocket-ace-palette.constants';
import { ShipAnimator } from './ship-animator';
import { WreckYard } from './wreck-yard';

const MAX_BULLETS = 900;
const MAX_SHOTS = 80;
const MAX_PICKUPS = 40;
/** A spark that vanishes this close to the ship has crashed into it; any other just flew away. */
const CRASH_R = 0.2;
/** Size of the flash for each kind of explosion, as a multiple of the base mesh. */
const BURST_SIZE: Partial<Record<PocketAceEvent['type'], number>> = { 'enemy-down': 1, 'boss-down': 6, 'ship-hit': 0.4 };

/**
 * Draws the whole game straight with three.js, so hundreds of bullets cost a few draw calls
 * and no Angular work per frame.
 */
export class PocketAceRenderer {
  private readonly root: ThreeObject;
  private readonly ship: ThreeObject;
  private readonly enemies = new Map<number, { mesh: ThreeObject; animator: EnemyAnimator; enemy: PocketAceEnemy }>();
  private readonly bullets: ThreeObject;
  private readonly shots: ThreeObject;
  /** One instanced mesh per part of the charge. */
  private pickups: ThreeObject[];
  private readonly models: PocketAceModels;
  private hasShipModel = false;
  private hasChargeModel = false;
  private readonly beam: ThreeObject;
  private readonly bossBar: ThreeObject;
  private readonly bursts: BurstYard;
  private readonly debris: DebrisSwarm;
  private readonly wrecks: WreckYard;
  private readonly flames: FlameSwarm;
  private readonly shipAnimator: ShipAnimator;
  private readonly reducedMotion = prefersReducedMotion();
  private head: Vec3 = { x: 0, y: 1.6, z: 0 };
  private readonly dummy: ThreeObject;
  private readonly forward: ThreeObject;
  private readonly up: ThreeObject;

  constructor(
    private readonly T: Three,
    private readonly scene: ThreeObject,
    webgl: ThreeObject
  ) {
    this.models = new PocketAceModels(T, webgl);
    this.root = new T.Group();
    this.ship = buildShip(T);
    this.shipAnimator = new ShipAnimator(T, this.ship);
    this.bursts = new BurstYard(T, this.root);
    this.debris = new DebrisSwarm(T);
    this.wrecks = new WreckYard(this.debris, this.bursts, (mesh) => this.discard(mesh));
    this.flames = new FlameSwarm(T);
    this.bullets = buildSwarm(T, new T.IcosahedronGeometry(1, 1), PALETTE.bullet, MAX_BULLETS);
    this.shots = buildSwarm(T, new T.BoxGeometry(0.014, 0.014, 0.12), PALETTE.shot, MAX_SHOTS);
    this.pickups = [buildSwarm(T, new T.OctahedronGeometry(0.035, 0), PALETTE.charge, MAX_PICKUPS)];
    this.beam = buildBeam(T);
    this.bossBar = buildBossBar(T);
    this.root.add(buildArena(T), this.ship, this.bullets, this.shots, ...this.pickups, this.beam, this.bossBar);
    this.root.add(this.debris.mesh, this.flames.mesh);
    scene.add(this.root);
    this.dummy = new T.Object3D();
    this.forward = new T.Vector3(0, 0, 1);
    this.up = new T.Vector3(0, 1, 0);
  }

  draw(state: PocketAceState, nowS: number, dt: number): void {
    this.swapInModels();
    this.head = state.head;
    this.flames.begin();
    this.drawShip(state, nowS, dt);
    this.drawEnemies(state, nowS, dt);
    this.flames.end();
    this.drawBullets(state);
    this.drawShots(state);
    this.drawPickups(state, nowS);
    this.drawBeam(state);
    this.wrecks.draw(dt, state.head);
    this.debris.draw(dt);
    this.bursts.draw(dt);
  }

  /** Effects for what just happened. */
  react(events: PocketAceEvent[]): void {
    for (const event of events) {
      if (!event.at) continue;
      const size = BURST_SIZE[event.type];
      if (size) this.bursts.add(event.at, size, this.head);
      if (event.type === 'ship-hit') this.hitShip(event.at, events);
    }
  }

  dispose(): void {
    this.scene.remove(this.root);
    this.root.traverse((node: ThreeObject) => {
      node.geometry?.dispose?.();
      node.material?.dispose?.();
    });
    this.models.dispose();
  }

  /** Replaces the simple ship and charges as soon as their models are loaded. */
  private swapInModels(): void {
    const ship = this.hasShipModel ? null : this.models.get('ship');
    if (ship) {
      this.hasShipModel = true;
      this.ship.clear();
      this.ship.add(ship);
      this.shipAnimator.refresh();
    }
    const charge = this.hasChargeModel ? null : this.models.get('charge');
    if (charge) {
      this.hasChargeModel = true;
      this.root.remove(...this.pickups);
      this.pickups = buildModelSwarm(this.T, charge, MAX_PICKUPS);
      this.root.add(...this.pickups);
    }
  }

  private drawShip(state: PocketAceState, nowS: number, dt: number): void {
    const { ship, invulnerableS, status } = state;
    const { pos, dir } = ship;
    this.ship.position.set(pos.x, pos.y, pos.z);
    this.ship.lookAt(pos.x + dir.x, pos.y + dir.y, pos.z + dir.z);
    // Blinks while it can't be hit; hidden once the run is lost.
    const blink = invulnerableS > 0 && Math.floor(nowS * 14) % 2 === 0;
    this.ship.visible = status !== 'gameover' && !blink;
    this.shipAnimator.update(state, nowS, dt);
    this.shipAnimator.addFlames(this.flames, state);
  }

  /** A hit throws chips; the last one blows the whole ship up. */
  private hitShip(at: Vec3, events: PocketAceEvent[]): void {
    const isLast = events.some(({ type }) => type === 'gameover');
    this.debris.throwFrom(at, PALETTE.shipGlow, isLast ? 60 : 14, isLast ? 1.2 : 0.5);
    if (isLast) this.bursts.add(at, 1.5, this.head);
    if (!this.reducedMotion) this.shipAnimator.jolt();
  }

  private drawEnemies({ enemies, ship }: PocketAceState, nowS: number, dt: number): void {
    const seen = new Set<number>();
    let boss: PocketAceEnemy | null = null;
    for (const enemy of enemies) {
      seen.add(enemy.id);
      const drawn = this.enemies.get(enemy.id) ?? this.addEnemy(enemy);
      drawn.enemy = enemy;
      aimEnemy(drawn.mesh, enemy, ship.pos, nowS);
      drawn.animator.update(enemy, dt);
      lightEnemy(drawn.mesh, enemy);
      const speed = Math.hypot(enemy.vel.x, enemy.vel.y, enemy.vel.z);
      for (const { node } of drawn.animator.rig.flame) this.flames.add(node, 1.5 + speed * 2, ENEMY_COLOR[enemy.kind]);
      if (enemy.kind === 'hive') boss = enemy;
    }
    for (const [id, { mesh, animator, enemy }] of this.enemies) {
      if (seen.has(id)) continue;
      this.enemies.delete(id);
      const hasCrashed = enemy.kind === 'spark' && mesh.position.distanceTo(this.ship.position) < CRASH_R;
      if (enemy.hp <= 0 || hasCrashed) this.wrecks.add(mesh, animator.rig, enemy.kind);
      else this.discard(mesh);
    }
    this.drawBossBar(boss);
  }

  private addEnemy(enemy: PocketAceEnemy): { mesh: ThreeObject; animator: EnemyAnimator; enemy: PocketAceEnemy } {
    const mesh = this.models.enemy(enemy.kind) ?? buildEnemy(this.T, enemy.kind);
    this.root.add(mesh);
    const drawn = { mesh, animator: new EnemyAnimator(mesh), enemy };
    this.enemies.set(enemy.id, drawn);
    return drawn;
  }

  private discard(mesh: ThreeObject): void {
    this.root.remove(mesh);
    mesh.traverse((node: ThreeObject) => {
      // Copies of a model share its geometry with the next ones.
      if (!mesh.userData['isModel']) node.geometry?.dispose?.();
      node.material?.dispose?.();
    });
  }

  private drawBossBar(boss: PocketAceEnemy | null): void {
    this.bossBar.visible = boss !== null;
    if (!boss) return;
    this.bossBar.position.set(boss.pos.x, boss.pos.y + 0.7, boss.pos.z);
    const ratio = Math.max(0, boss.hp / boss.maxHp);
    const fill = this.bossBar.userData['fill'];
    fill.scale.x = Math.max(0.001, ratio);
    fill.position.x = (ratio - 1) / 2;
  }

  private drawBullets({ bullets }: PocketAceState): void {
    const count = Math.min(bullets.length, MAX_BULLETS);
    for (let i = 0; i < count; i++) {
      const { pos, radius } = bullets[i];
      this.place(pos, radius);
      this.bullets.setMatrixAt(i, this.dummy.matrix);
    }
    this.finish(this.bullets, count);
  }

  private drawShots({ shots, status }: PocketAceState): void {
    const count = status === 'playing' ? Math.min(shots.length, MAX_SHOTS) : 0;
    for (let i = 0; i < count; i++) {
      const { pos, vel } = shots[i];
      this.dummy.position.set(pos.x, pos.y, pos.z);
      this.dummy.quaternion.setFromUnitVectors(this.forward, new this.T.Vector3(vel.x, vel.y, vel.z).normalize());
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.shots.setMatrixAt(i, this.dummy.matrix);
    }
    this.finish(this.shots, count);
  }

  private drawPickups({ pickups }: PocketAceState, nowS: number): void {
    const count = Math.min(pickups.length, MAX_PICKUPS);
    for (let i = 0; i < count; i++) {
      const { pos, ageS, id } = pickups[i];
      const bob = this.reducedMotion ? 0 : Math.sin(nowS * 3 + id) * 0.01;
      this.place({ ...pos, y: pos.y + bob }, Math.max(0.01, popIn(ageS / 0.35)), nowS * 2 + id);
      for (const part of this.pickups) part.setMatrixAt(i, this.dummy.matrix);
    }
    for (const part of this.pickups) this.finish(part, count);
  }

  private drawBeam({ overdriveS, ship }: PocketAceState): void {
    this.beam.visible = overdriveS > 0;
    if (!this.beam.visible) return;
    const { pos, dir } = ship;
    const half = OVERDRIVE_LENGTH / 2;
    this.beam.position.set(pos.x + dir.x * half, pos.y + dir.y * half, pos.z + dir.z * half);
    this.beam.quaternion.setFromUnitVectors(this.up, new this.T.Vector3(dir.x, dir.y, dir.z));
    // Snaps open and closes at the end, with a slight throb.
    const width = Math.min(1, (OVERDRIVE_S - overdriveS) * 10, overdriveS * 5) * (1 + Math.sin(overdriveS * 40) * 0.25);
    this.beam.scale.set(width, OVERDRIVE_LENGTH, width);
  }

  private place(pos: Vec3, size: number, spin = 0): void {
    this.dummy.position.set(pos.x, pos.y, pos.z);
    this.dummy.rotation.set(0, spin, 0);
    this.dummy.scale.setScalar(size);
    this.dummy.updateMatrix();
  }

  private finish(mesh: ThreeObject, count: number): void {
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
  }
}
