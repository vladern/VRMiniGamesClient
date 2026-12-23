import type { DroneMotion, DroneMotionInput } from './ablast-motion.types';

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

export function easeOutBack(t: number): number {
  t = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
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

export function popScale(sinceChangeS: number, reducedMotion: boolean): number {
  if (reducedMotion || sinceChangeS < 0 || sinceChangeS >= 0.25) return 1;
  return 1 + 0.18 * (1 - sinceChangeS / 0.25);
}
