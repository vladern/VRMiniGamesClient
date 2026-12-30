import { firePlayerShot } from './engine/player-fire';
import { ABLAST_WAVES } from './ablast-waves';
import { weaponSpec } from './ablast-weapons';
import type { AblastWeaponId } from './ablast-weapons.types';
import { SLOW_MOTION } from './ablast.constants';
import type { AblastEvent, AblastState, Vec3 } from './ablast.types';
import { AblastWorld } from './engine/ablast-world';
import { hitPlayer, interceptBullets, moveBullets } from './engine/bullets';
import { resolveDivers } from './engine/divers';
import { hitEnemies } from './engine/enemy-hits';
import { setupWave, updateSpawns } from './engine/enemy-spawner';
import { updateEnemies } from './engine/enemy-updates';
import { updateFireworks } from './engine/fireworks';
import { updatePickups } from './engine/pickups';
import { updateFlashes, updateWeaponTimer } from './engine/timers';
import { advanceWave } from './engine/wave-flow';

/** Rules of Volt Akimbo. The systems in ./engine do the work; this class runs them in order. */
export class AblastEngine {
  private readonly world: AblastWorld;
  private readonly arenaRadius: number;

  constructor(options?: { maxWaves?: number; arenaRadius?: number }) {
    this.arenaRadius = options?.arenaRadius ?? 3.2;
    this.world = new AblastWorld(options?.maxWaves ?? ABLAST_WAVES.length);
  }

  getState(): AblastState {
    return this.world.state;
  }

  /** Overrides the player hit/aim point (e.g. real VR headset position). Pass null to use the rig default. */
  setHeadPosition(head: Vec3 | null): void {
    this.world.head = head;
  }

  startGame(): void {
    this.world.restart();
    this.world.state.status = 'playing';
    this.world.state.wave = 1;
    this.world.state.waveBannerTimer = 2.0;
    setupWave(this.world, 1, 0);
  }

  movePlayer(dx: number, dz: number, dt: number): void {
    const { state } = this.world;
    if (state.status !== 'playing') return;
    const speed = 3.6 * Math.min(Math.max(0, dt), 0.05);
    const x = state.playerX + dx * speed;
    const z = state.playerZ + dz * speed;
    const dist = Math.hypot(x, z);
    const scale = dist > this.arenaRadius ? this.arenaRadius / dist : 1;
    state.playerX = x * scale;
    state.playerZ = z * scale;
  }

  /** Seconds between trigger pulls for the equipped weapon. */
  fireCooldown(): number {
    return weaponSpec(this.world.state.weapon).cooldown;
  }

  equipWeapon(weapon: AblastWeaponId): void {
    this.world.equipWeapon(weapon);
  }

  firePlayerShot(origin: Vec3, dir: Vec3): AblastEvent[] {
    if (this.world.state.status !== 'playing') return [];
    return firePlayerShot(this.world, origin, dir);
  }

  step(dt: number): AblastEvent[] {
    const events: AblastEvent[] = [];
    const { world } = this;
    const { state } = world;
    const realDt = Math.min(Math.max(0, dt), 0.05);
    if (realDt === 0) return events;
    const stepDt = world.slowTimer > 0 ? realDt * SLOW_MOTION : realDt;
    world.slowTimer = Math.max(0, world.slowTimer - realDt);

    updateFlashes(world, stepDt);
    if (state.status === 'victory') updateFireworks(world, stepDt, 0.28, 9);
    if (state.status !== 'playing') return events;
    if (world.finaleTimer > 0) {
      this.stepFinale(realDt, stepDt, events);
      return events;
    }

    state.time += stepDt;
    world.graceTimer = Math.max(0, world.graceTimer - stepDt);
    updateWeaponTimer(world, stepDt, events);
    updatePickups(world, stepDt, events);
    updateSpawns(world, stepDt, events);
    updateEnemies(world, stepDt, events);
    resolveDivers(world, events);
    if (state.health <= 0) return events;

    moveBullets(world, stepDt);
    interceptBullets(world, stepDt, events);
    if (hitEnemies(world, stepDt, events)) return events;
    hitPlayer(world, events);
    advanceWave(world, events);
    return events;
  }

  private stepFinale(realDt: number, stepDt: number, events: AblastEvent[]): void {
    const { world } = this;
    world.finaleTimer -= realDt;
    updateFireworks(world, stepDt, 0.07, 2.4);
    if (world.finaleTimer > 0) return;
    world.state.status = 'victory';
    events.push({ type: 'victory' });
  }
}
