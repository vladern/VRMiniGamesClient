export type BlasterSlot = 'desktop' | 'left' | 'right';

export interface BlasterPose {
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  pitchDeg: number;
  rollDeg: number;
  flashVisible: boolean;
  flashScale: number;
  flashSpinRad: number;
  lightIntensity: number;
}

export class AblastWeaponAnimator {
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

  triggerFire(slot: BlasterSlot): void {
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
    for (const slot of ['desktop', 'left', 'right'] as BlasterSlot[]) {
      const s = this.slots[slot];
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
    };
  }

  reset(): void {
    for (const slot of ['desktop', 'left', 'right'] as BlasterSlot[]) {
      const s = this.slots[slot];
      s.recoil = 0;
      s.recoilVel = 0;
      s.flashTimer = 0;
      s.lightIntensity = 0;
    }
  }
}
