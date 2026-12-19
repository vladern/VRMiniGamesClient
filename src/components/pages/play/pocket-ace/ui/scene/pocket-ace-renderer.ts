import type { Three, ThreeObject } from '../../../../../shared/aframe/three.types';
import { OVERDRIVE_LENGTH } from '../../domain/pocket-ace.constants';
import type { PocketAceEnemy, PocketAceEvent, PocketAceState, Vec3 } from '../../domain/pocket-ace.types';
import { aimEnemy, lightEnemy } from './enemy-look';
import { buildArena, buildBeam, buildBossBar, buildBurst, buildEnemy, buildModelSwarm, buildShip, buildSwarm } from './pocket-ace-meshes';
import { PocketAceModels } from './pocket-ace-models';
import { PALETTE } from './pocket-ace-palette.constants';

const MAX_BULLETS = 900;
const MAX_SHOTS = 80;
const MAX_PICKUPS = 40;
const BURST_S = 0.35;
/** Size of the flash for each kind of explosion, as a multiple of the base mesh. */
const BURST_SIZE: Partial<Record<PocketAceEvent['type'], number>> = { 'enemy-down': 1, 'boss-down': 6, 'ship-hit': 0.4 };

/**
 * Draws the whole game straight with three.js, so hundreds of bullets cost a few draw calls
 * and no Angular work per frame.
 */
export class PocketAceRenderer {
  private readonly root: ThreeObject;
  private readonly ship: ThreeObject;
  private readonly enemies = new Map<number, ThreeObject>();
  private readonly bullets: ThreeObject;
  private readonly shots: ThreeObject;
  /** One instanced mesh per part of the charge. */
  private pickups: ThreeObject[];
  private readonly models: PocketAceModels;
  private hasShipModel = false;
  private hasChargeModel = false;
  private readonly beam: ThreeObject;
  private readonly bossBar: ThreeObject;
  private readonly bursts: { mesh: ThreeObject; ageS: number }[] = [];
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
    this.bullets = buildSwarm(T, new T.IcosahedronGeometry(1, 1), PALETTE.bullet, MAX_BULLETS);
    this.shots = buildSwarm(T, new T.BoxGeometry(0.014, 0.014, 0.12), PALETTE.shot, MAX_SHOTS);
    this.pickups = [buildSwarm(T, new T.OctahedronGeometry(0.035, 0), PALETTE.charge, MAX_PICKUPS)];
    this.beam = buildBeam(T);
    this.bossBar = buildBossBar(T);
    this.root.add(buildArena(T), this.ship, this.bullets, this.shots, ...this.pickups, this.beam, this.bossBar);
    scene.add(this.root);
    this.dummy = new T.Object3D();
    this.forward = new T.Vector3(0, 0, 1);
    this.up = new T.Vector3(0, 1, 0);
  }

  draw(state: PocketAceState, nowS: number, dt: number): void {
    this.swapInModels();
    this.drawShip(state, nowS);
    this.drawEnemies(state, nowS);
    this.drawBullets(state);
    this.drawShots(state);
    this.drawPickups(state, nowS);
    this.drawBeam(state);
    this.drawBursts(dt);
  }

  /** Effects for what just happened. */
  react(events: PocketAceEvent[]): void {
    for (const event of events) {
      if (!event.at) continue;
      const size = BURST_SIZE[event.type];
      if (size) this.burst(event.at, size);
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
    }
    const charge = this.hasChargeModel ? null : this.models.get('charge');
    if (charge) {
      this.hasChargeModel = true;
      this.root.remove(...this.pickups);
      this.pickups = buildModelSwarm(this.T, charge, MAX_PICKUPS);
      this.root.add(...this.pickups);
    }
  }

  private drawShip({ ship, invulnerableS, status }: PocketAceState, nowS: number): void {
    const { pos, dir } = ship;
    this.ship.position.set(pos.x, pos.y, pos.z);
    this.ship.lookAt(pos.x + dir.x, pos.y + dir.y, pos.z + dir.z);
    // Blinks while it can't be hit; hidden once the run is lost.
    const blink = invulnerableS > 0 && Math.floor(nowS * 14) % 2 === 0;
    this.ship.visible = status !== 'gameover' && !blink;
  }

  private drawEnemies({ enemies, ship }: PocketAceState, nowS: number): void {
    const seen = new Set<number>();
    let boss: PocketAceEnemy | null = null;
    for (const enemy of enemies) {
      seen.add(enemy.id);
      let mesh = this.enemies.get(enemy.id);
      if (!mesh) {
        mesh = this.models.enemy(enemy.kind) ?? buildEnemy(this.T, enemy.kind);
        this.enemies.set(enemy.id, mesh);
        this.root.add(mesh);
      }
      aimEnemy(mesh, enemy, ship.pos, nowS);
      lightEnemy(mesh, enemy);
      if (enemy.kind === 'hive') boss = enemy;
    }
    for (const [id, mesh] of this.enemies) {
      if (seen.has(id)) continue;
      this.root.remove(mesh);
      mesh.traverse((node: ThreeObject) => {
        // Copies of a model share its geometry with the next ones.
        if (!mesh.userData['isModel']) node.geometry?.dispose?.();
        node.material?.dispose?.();
      });
      this.enemies.delete(id);
    }
    this.drawBossBar(boss);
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

  private drawShots({ shots }: PocketAceState): void {
    const count = Math.min(shots.length, MAX_SHOTS);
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
      this.place(pickups[i].pos, 1, nowS * 2);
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
    this.beam.scale.set(1 + Math.sin(overdriveS * 40) * 0.3, OVERDRIVE_LENGTH, 1);
  }

  private burst(at: Vec3, size: number): void {
    const mesh = buildBurst(this.T);
    mesh.position.set(at.x, at.y, at.z);
    mesh.userData['size'] = size;
    this.root.add(mesh);
    this.bursts.push({ mesh, ageS: 0 });
  }

  private drawBursts(dt: number): void {
    for (const burst of [...this.bursts]) {
      burst.ageS += dt;
      const k = burst.ageS / BURST_S;
      if (k >= 1) {
        this.root.remove(burst.mesh);
        burst.mesh.geometry.dispose();
        burst.mesh.material.dispose();
        this.bursts.splice(this.bursts.indexOf(burst), 1);
        continue;
      }
      burst.mesh.scale.setScalar((0.5 + k * 2.5) * burst.mesh.userData['size']);
      burst.mesh.material.opacity = 1 - k;
    }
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
