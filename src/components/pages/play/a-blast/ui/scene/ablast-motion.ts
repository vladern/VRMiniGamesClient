
export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

export function easeOutBack(t: number): number {
  t = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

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

function clampRange(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function droneMotion(i: DroneMotionInput): DroneMotion {
  const hit = clamp01(i.hitFlash / 0.15);
  const spawn = easeOutBack(i.spawnAgeS / 0.6);

  if (i.reducedMotion) {
    return {
      bobY: 0,
      shakeX: 0,
      rollDeg: 0,
      pitchDeg: 0,
      scale: i.spawnAgeS >= 0.6 ? 1 + 0.1 * hit : clamp01(i.spawnAgeS / 0.6) + 0.1 * hit,
      flameScale: i.isCharging ? 1.4 : 1
    };
  }

  const bobY = Math.sin(i.timeS * 2.2 + i.id * 1.7) * 0.08;
  const shakeX = Math.sin(i.timeS * 90) * 0.05 * hit;
  const rollDeg = clampRange(-i.vx * 14, -28, 28) + Math.sin(i.timeS * 1.3 + i.id) * 4;
  const pitchDeg = clampRange(i.vy * 10, -15, 15);
  const charge = i.isCharging ? 1 + 0.07 * Math.sin(i.timeS * 22) : 1;
  const scale = spawn * (1 + 0.14 * hit) * charge;
  const flameScale = (i.isCharging ? 1.5 : 1) * (0.85 + 0.2 * Math.sin(i.timeS * 31 + i.id * 2.3));

  return { bobY, shakeX, rollDeg, pitchDeg, scale, flameScale };
}

export interface Spark { x: number; y: number; z: number; size: number; opacity: number }

export function explosionSparks(age: number, maxAge: number, scale: number, seed: number, count = 10): Spark[] {
  if (count <= 0) return [];
  const t = maxAge > 0 ? clamp01(age / maxAge) : 1;
  const travel = (1 - (1 - t) * (1 - t)) * scale * 1.8;

  const sparks: Spark[] = [];
  for (let k = 0; k < count; k++) {
    const yN = 1 - (2 * (k + 0.5)) / count;
    const r = Math.sqrt(1 - yN * yN);
    const theta = k * 2.399963229728653 + seed * 0.7;
    const dirX = Math.cos(theta) * r;
    const dirY = yN;
    const dirZ = Math.sin(theta) * r;

    const xRaw = dirX * travel;
    const yRaw = dirY * travel - t * t * 0.35 * scale;
    const zRaw = dirZ * travel;
    const sizeRaw = 0.03 + 0.11 * (1 - t);
    const opacityRaw = 1 - t;

    sparks.push({
      x: Math.round(xRaw * 1000) / 1000,
      y: Math.round(yRaw * 1000) / 1000,
      z: Math.round(zRaw * 1000) / 1000,
      size: Math.round(sizeRaw * 1000) / 1000,
      opacity: Math.round(opacityRaw * 1000) / 1000
    });
  }

  return sparks;
}

export function popScale(sinceChangeS: number, reducedMotion: boolean): number {
  if (reducedMotion || sinceChangeS < 0 || sinceChangeS >= 0.25) return 1;
  return 1 + 0.18 * (1 - sinceChangeS / 0.25);
}
