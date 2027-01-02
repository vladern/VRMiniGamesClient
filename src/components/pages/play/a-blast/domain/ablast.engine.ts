import { firePlayerShot } from './engine/player-fire';
import { ABLAST_WAVES, sectorOf } from './ablast-waves';
import { weaponSpec } from './ablast-weapons';
import type { AblastWeaponId } from './ablast-weapons.types';
import { SLOW_MOTION } from './ablast.constants';
import type { AblastDeflectorPose, AblastEvent, AblastGun, AblastState, Vec3 } from './ablast.types';
import { AblastWorld } from './engine/ablast-world';
import { hitPlayer, interceptBullets, moveBullets } from './engine/bullets';
import { deflectShots, updateDeflector } from './engine/deflector';
import { resolveDivers } from './engine/divers';
import { hitEnemies } from './engine/enemy-hits';
import { setupWave, updateSpawns } from './engine/enemy-spawner';
import { updateEnemies } from './engine/enemy-updates';
import { updateFireworks } from './engine/fireworks';
import { cutWeb, updateGluedGuns } from './engine/glued-guns';
import { updatePickups } from './engine/pickups';
import { resolveSpiders } from './engine/spider-contact';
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

  startGame(wave = 1): void {
    this.world.restart();
    this.world.state.status = 'playing';
    this.world.state.wave = wave;
    this.world.state.sector = sectorOf(wave);
    this.world.state.waveBannerTimer = 2.0;
    setupWave(this.world, wave, 0);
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

  /** Where the guns are in a headset. Null on a flat screen, where there is only one. */
  setHands(hands: Record<'left' | 'right', Vec3> | null): void {
    this.world.hands = hands;
  }

  /** Where the player holds the deflector, or null when it is lowered. */
  setDeflector(pose: AblastDeflectorPose | null): void {
    this.world.deflector = pose;
  }

  /** A glued gun does nothing. `sight` is where the player really points, before any help with the aim. */
  firePlayerShot(origin: Vec3, dir: Vec3, gun: AblastGun = 'desktop', sight: Vec3 = dir): AblastEvent[] {
    if (this.world.state.status !== 'playing' || this.world.state.webbed[gun] > 0) return [];
    return [...cutWeb(this.world, origin, sight, gun), ...firePlayerShot(this.world, origin, dir)];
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
    updateDeflector(world, stepDt);
    updateGluedGuns(world, stepDt, events);
    updatePickups(world, stepDt, events);
    updateSpawns(world, stepDt, events);
    updateEnemies(world, stepDt, events);
    moveBullets(world, stepDt);
    // Before anything reaches the head.
    if (deflectShots(world, stepDt, events)) return events;
    resolveDivers(world, events);
    resolveSpiders(world, events);
    if (state.health <= 0) return events;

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
