export interface DroneMotionInput {
  id: number;
  timeS: number;
  spawnAgeS: number;
  vx: number;
  vy: number;
  hitFlash: number;
  isCharging: boolean;
  reducedMotion: boolean;
}

export interface DroneMotion {
  bobY: number;
  shakeX: number;
  rollDeg: number;
  pitchDeg: number;
  scale: number;
  flameScale: number;
}
