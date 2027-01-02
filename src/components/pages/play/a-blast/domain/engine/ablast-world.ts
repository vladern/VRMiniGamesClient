import { ABLAST_WAVES, waveSpecFor } from '../ablast-waves';
import type { AblastWaveSpec } from '../ablast-waves.types';
import { WEAPON_DURATION_S } from '../ablast-weapons.constants';
import type { AblastWeaponId } from '../ablast-weapons.types';
import { HIT_GRACE_S } from '../ablast.constants';
import type { AblastDeflectorPose, AblastEnemyType, AblastEvent, AblastState, Vec3 } from '../ablast.types';
import { createAblastState } from './ablast-state';

/** What the engine's systems share: the public state, the wave script and the running timers. */
export class AblastWorld {
  state: AblastState;
  wave: AblastWaveSpec = waveSpecFor(1, ABLAST_WAVES.length);
  /** Player hit/aim point set from outside (the real headset); null uses the rig default. */
  head: Vec3 | null = null;
  /** Where the guns are in a headset; null on a flat screen, with a single gun. */
  hands: Record<'left' | 'right', Vec3> | null = null;
  /** Where the player holds the deflector; null while lowered. */
  deflector: AblastDeflectorPose | null = null;
  /** Ran out of energy: it has to be lowered before it works again. */
  isDeflectorSpent = false;
  spawnQueue: AblastEnemyType[] = [];
  spawnTimer = 0;
  spawnIndex = 0;
  waveKills = 0;
  dropIndex = 0;
  supplyTimer = 0;
  /** Short invulnerability after a hit, so one burst cannot end the run. */
  graceTimer = 0;
  /** Real seconds of slow motion left after a boss kill. */
  slowTimer = 0;
  finaleTimer = 0;
  fireworkTimer = 0;
  finaleAt: Vec3 = { x: 0, y: 2.5, z: -9 };
  private lastId = 0;

  constructor(maxWaves: number) {
    this.state = createAblastState(maxWaves);
  }

  newId(): number {
    return ++this.lastId;
  }

  /** The id the next object will get, used as a cheap deterministic seed. */
  peekId(): number {
    return this.lastId + 1;
  }

  restart(): void {
    this.state = createAblastState(this.state.maxWaves);
    this.dropIndex = 0;
    this.isDeflectorSpent = false;
    this.graceTimer = 0;
    this.slowTimer = 0;
    this.finaleTimer = 0;
  }

  headPoint(): Vec3 {
    return this.head ?? { x: this.state.playerX, y: 1.55, z: this.state.playerZ };
  }

  /** Equips a weapon for WEAPON_DURATION_S seconds (pulse is permanent). */
  equipWeapon(weapon: AblastWeaponId): void {
    this.state.weapon = weapon;
    this.state.weaponTimer = weapon === 'pulse' ? 0 : WEAPON_DURATION_S;
  }

  explode(at: Vec3, color: string, maxAge: number, scale: number): void {
    this.state.explosions.push({ id: this.newId(), x: at.x, y: at.y, z: at.z, color, age: 0, maxAge, scale });
  }

  hurtPlayer(from: Vec3, events: AblastEvent[]): void {
    if (this.graceTimer > 0) return;
    this.graceTimer = HIT_GRACE_S;
    this.state.combo = 0;
    this.state.hitsTaken++;
    this.state.health = Math.max(0, this.state.health - 1);
    this.state.hurtFlash = 0.45;
    if (this.state.health <= 0) {
      this.state.status = 'gameover';
      events.push({ type: 'gameover', from });
    } else {
      events.push({ type: 'player-hit', from });
    }
  }
}
