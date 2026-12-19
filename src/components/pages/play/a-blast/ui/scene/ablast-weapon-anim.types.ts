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
