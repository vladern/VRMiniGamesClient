import type { AblastWeaponId } from '../../../domain/ablast-weapons.types';
import type { GunPose } from './gun-pose.types';
import { SHIELD_SWAP } from './guns.constants';

const KICK_S = 0.018;
/** Seconds the slide needs to come back. The rapid gun fires every 0.08 s. */
const SLIDE_S: Record<AblastWeaponId, number> = { pulse: 0.12, spread: 0.2, rapid: 0.055, rail: 0.26 };
/** Seconds the mouth or the rails need to close again. */
const OPEN_S = 0.42;
const TWIRL_S = 0.42;
const DRUM_STEP = Math.PI / 3;
const SPIN_SPEED = 34;
const SPIN_LOSS = 1.5;
/** A finger that keeps the trigger down lets go a little between shots. */
const HELD_PULL = 0.6;
/** Seconds to change the gun for the deflector. */
const SHIELD_S = 0.2;
const REGRIP_EVERY_S = 5.5;
const REGRIP_S = 0.9;
const LONG_AGO = 99;

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const smooth = (value: number): number => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};
/** Jumps to 1 and comes back slowly. */
const kickBack = (age: number, back: number): number => (age < KICK_S ? age / KICK_S : 1 - smooth((age - KICK_S) / back));

/** The moving pieces of one gun and the fingers around it. Only numbers: gun-rig.ts and hand-rig.ts apply them. */
export class GunMotion {
  private weapon: AblastWeaponId = 'pulse';
  private sinceShot = LONG_AGO;
  private sinceSwap = LONG_AGO;
  private held = 0;
  private trigger = 0;
  private spinSpeed = 0;
  private spinRad = 0;
  private drumRad = 0;
  private drumTarget = 0;
  private restS = 0;
  private isShielding = false;
  private shield = 0;

  /** `restS` shifts the moment when the fingers move, so that both hands don't do it at once. */
  constructor(private readonly startRestS = 0) {
    this.restS = startRestS;
  }

  /** `isCalm` skips the twirl, for people who prefer less motion. */
  equip(weapon: AblastWeaponId, isCalm = false): void {
    if (weapon === this.weapon) return;
    this.weapon = weapon;
    this.sinceShot = LONG_AGO;
    this.sinceSwap = isCalm ? LONG_AGO : 0;
  }

  /** How far the player pulls the trigger, from 0 to 1. */
  hold(pull: number): void {
    this.held = clamp01(pull);
  }

  /** Puts the gun away and takes the handle of the deflector, or the other way round. */
  deflect(isUp: boolean): void {
    this.isShielding = isUp;
  }

  fire(): void {
    this.sinceShot = 0;
    this.shield = 0;
    // A shot matters more than the twirl: the gun is back in place at once.
    this.sinceSwap = LONG_AGO;
    this.trigger = 1;
    this.restS = this.startRestS;
    if (this.weapon === 'spread') this.drumTarget += DRUM_STEP;
    if (this.weapon === 'rapid') this.spinSpeed = SPIN_SPEED;
  }

  step(dt: number): void {
    this.sinceShot = Math.min(LONG_AGO, this.sinceShot + dt);
    this.sinceSwap = Math.min(LONG_AGO, this.sinceSwap + dt);
    this.restS += dt;
    const change = dt / SHIELD_S;
    this.shield = clamp01(this.shield + (this.isShielding ? change : -change));
    this.trigger += (this.held * HELD_PULL - this.trigger) * (1 - Math.exp(-14 * dt));
    this.spinSpeed *= Math.exp(-SPIN_LOSS * dt);
    this.spinRad = (this.spinRad + this.spinSpeed * dt) % (Math.PI * 2);
    this.drumRad += (this.drumTarget - this.drumRad) * (1 - Math.exp(-16 * dt));
  }

  reset(): void {
    this.sinceShot = this.sinceSwap = LONG_AGO;
    this.held = this.trigger = this.spinSpeed = this.shield = 0;
    this.isShielding = false;
    this.restS = this.startRestS;
  }

  pose(): GunPose {
    const { weapon, sinceShot, spinRad, drumRad } = this;
    const swap = clamp01(this.sinceSwap / TWIRL_S);
    const twirlRelease = swap < 1 ? smooth(swap / 0.12) * (1 - smooth((swap - 0.76) / 0.24)) : 0;
    const wave = (this.restS % REGRIP_EVERY_S) / REGRIP_S;
    return {
      trigger: clamp01(Math.max(this.trigger, this.held * HELD_PULL)),
      slide: kickBack(sinceShot, SLIDE_S[weapon]),
      open: kickBack(sinceShot, OPEN_S),
      spinRad,
      drumRad,
      glow: Math.exp(-sinceShot * 9),
      twirlRad: swap < 1 ? Math.PI * 2 * smooth(swap / 0.86) : 0,
      // The fingers open at the moment of the change and close on the other handle.
      release: Math.max(twirlRelease, smooth(1 - Math.abs(this.shield - SHIELD_SWAP) / SHIELD_SWAP)),
      regrip: wave < 1 && this.restS >= REGRIP_EVERY_S ? wave : 0,
      kick: kickBack(sinceShot, 0.16),
      shield: this.shield,
    };
  }
}
