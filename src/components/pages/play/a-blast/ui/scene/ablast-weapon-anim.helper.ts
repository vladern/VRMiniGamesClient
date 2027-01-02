import type { AblastWeaponId } from '../../domain/ablast-weapons.types';
import { FLASH_LOOKS } from './flash/flash-tongues.constants';
import { GunMotion } from './guns/gun-motion';
import type { BlasterPose, BlasterSlot } from './ablast-weapon-anim.types';

const SLOTS: readonly BlasterSlot[] = ['desktop', 'left', 'right'];

/** The recoil and the flash of each gun, and the motion of its pieces. */
export class AblastWeaponAnimator {
  private weapon: AblastWeaponId = 'pulse';
  private readonly motions: Record<BlasterSlot, GunMotion> = {
    desktop: new GunMotion(),
    left: new GunMotion(),
    right: new GunMotion(-2.3),
  };

  private slots: Record<BlasterSlot, {
    recoil: number;
    recoilVel: number;
    sinceShotS: number;
    phase: number;
    shots: number;
  }> = {} as Record<BlasterSlot, {
    recoil: number;
    recoilVel: number;
    sinceShotS: number;
    phase: number;
    shots: number;
  }>;

  private initSlot(slot: BlasterSlot): void {
    this.slots[slot] = {
      recoil: 0,
      recoilVel: 0,
      sinceShotS: Infinity,
      phase: slot === 'desktop' ? 0 : slot === 'left' ? 0.8 : 2.4,
      shots: 0,
    };
  }

  constructor() {
    this.initSlot('desktop');
    this.initSlot('left');
    this.initSlot('right');
  }

  /** Both hands always carry the same weapon. */
  equip(weapon: AblastWeaponId, isCalm = false): void {
    if (weapon !== this.weapon) for (const slot of SLOTS) this.slots[slot].sinceShotS = Infinity;
    this.weapon = weapon;
    for (const slot of SLOTS) this.motions[slot].equip(weapon, isCalm);
  }

  /** How far a trigger is down, from 0 to 1. */
  hold(slot: BlasterSlot, pull: number): void {
    this.motions[slot].hold(pull);
  }

  /** Changes the gun of a hand for the handle of the deflector, and back. */
  deflect(slot: BlasterSlot, isUp: boolean): void {
    this.motions[slot].deflect(isUp);
  }

  triggerFire(slot: BlasterSlot): void {
    this.motions[slot].fire();
    const s = this.slots[slot];
    s.shots++;
    s.sinceShotS = 0;
    s.recoil = Math.min(1, s.recoil + 0.85);
    s.recoilVel = 4.2;
  }

  step(dt: number): void {
    const clampedDt = Math.min(Math.max(0, dt), 0.05);
    for (const slot of SLOTS) {
      const s = this.slots[slot];
      this.motions[slot].step(clampedDt);
      s.phase += clampedDt * 3.2;

      s.recoil += s.recoilVel * clampedDt;
      s.recoilVel -= (s.recoil * 160 + s.recoilVel * 22) * clampedDt;

      if (Math.abs(s.recoil) < 0.002 && Math.abs(s.recoilVel) < 0.01) {
        s.recoil = 0;
        s.recoilVel = 0;
      }

      s.recoil = Math.max(-0.12, Math.min(1.0, s.recoil));
      s.sinceShotS += clampedDt;
    }
  }

  getPose(slot: BlasterSlot): BlasterPose {
    const s = this.slots[slot];
    const idleY = Math.sin(s.phase) * 0.004;
    const idleRoll = Math.cos(s.phase * 0.75) * 1.1;

    const kick = Math.max(0, s.recoil);
    const offsetX = 0;
    const offsetY = idleY + kick * 0.022;
    const offsetZ = s.recoil * 0.065;
    const pitchDeg = s.recoil * 15;
    const rollDeg = idleRoll + (slot === 'left' ? -kick * 3 : kick * 3);

    return {
      offsetX,
      offsetY,
      offsetZ,
      pitchDeg,
      rollDeg,
      flashAge: Math.min(1, s.sinceShotS / FLASH_LOOKS[this.weapon].lastsS),
      shots: s.shots,
      gun: this.motions[slot].pose(),
    };
  }

  reset(): void {
    for (const slot of SLOTS) {
      const s = this.slots[slot];
      s.recoil = 0;
      s.recoilVel = 0;
      s.sinceShotS = Infinity;
      this.motions[slot].reset();
    }
  }
}
