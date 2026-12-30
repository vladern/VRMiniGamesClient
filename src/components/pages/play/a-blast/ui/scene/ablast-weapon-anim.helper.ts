import type { AblastWeaponId } from '../../domain/ablast-weapons.types';
import { GunMotion } from './guns/gun-motion';
import type { BlasterPose, BlasterSlot } from './ablast-weapon-anim.types';

const SLOTS: readonly BlasterSlot[] = ['desktop', 'left', 'right'];

/** The recoil and the flash of each gun, and the motion of its pieces. */
export class AblastWeaponAnimator {
  private readonly motions: Record<BlasterSlot, GunMotion> = {
    desktop: new GunMotion(),
    left: new GunMotion(),
    right: new GunMotion(-2.3),
  };

  private slots: Record<BlasterSlot, {
    recoil: number;
    recoilVel: number;
    flashTimer: number;
    flashDuration: number;
    flashSpinRad: number;
    lightIntensity: number;
    phase: number;
    shotsCount: number;
  }> = {} as Record<BlasterSlot, {
    recoil: number;
    recoilVel: number;
    flashTimer: number;
    flashDuration: number;
    flashSpinRad: number;
    lightIntensity: number;
    phase: number;
    shotsCount: number;
  }>;

  private initSlot(slot: BlasterSlot): void {
    this.slots[slot] = {
      recoil: 0,
      recoilVel: 0,
      flashTimer: 0,
      flashDuration: 0.095,
      flashSpinRad: 0,
      lightIntensity: 0,
      phase: slot === 'desktop' ? 0 : slot === 'left' ? 0.8 : 2.4,
      shotsCount: 0,
    };
  }

  constructor() {
    this.initSlot('desktop');
    this.initSlot('left');
    this.initSlot('right');
  }

  /** Both hands always carry the same weapon. */
  equip(weapon: AblastWeaponId, isCalm = false): void {
    for (const slot of SLOTS) this.motions[slot].equip(weapon, isCalm);
  }

  /** How far a trigger is down, from 0 to 1. */
  hold(slot: BlasterSlot, pull: number): void {
    this.motions[slot].hold(pull);
  }

  triggerFire(slot: BlasterSlot): void {
    this.motions[slot].fire();
    const s = this.slots[slot];
    s.shotsCount++;
    s.recoil = Math.min(1, s.recoil + 0.85);
    s.recoilVel = 4.2;
    s.flashTimer = 0.095;
    s.flashSpinRad = (s.flashSpinRad + 1.95 + (s.shotsCount % 3) * 0.65) % (Math.PI * 2);
    s.lightIntensity = 2.8;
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
      s.flashTimer = Math.max(0, s.flashTimer - clampedDt);
      s.lightIntensity = Math.max(0, s.lightIntensity - clampedDt * 24);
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

    const flashVisible = s.flashTimer > 0;
    const flashFrac = s.flashTimer / 0.095;
    const flashScale = flashVisible ? 0.65 + flashFrac * 0.55 : 0.001;

    return {
      offsetX,
      offsetY,
      offsetZ,
      pitchDeg,
      rollDeg,
      flashVisible,
      flashScale,
      flashSpinRad: s.flashSpinRad,
      lightIntensity: s.lightIntensity,
      gun: this.motions[slot].pose(),
    };
  }

  reset(): void {
    for (const slot of SLOTS) {
      const s = this.slots[slot];
      s.recoil = 0;
      s.recoilVel = 0;
      s.flashTimer = 0;
      s.lightIntensity = 0;
      this.motions[slot].reset();
    }
  }
}
