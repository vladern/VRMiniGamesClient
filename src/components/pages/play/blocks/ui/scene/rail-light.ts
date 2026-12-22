import type { ThreeObject } from '../../../../../shared/aframe/three.types';

/** Neon of the rails in each level. */
const LEVEL_COLORS = ['#00f5d4', '#5dff8f', '#ffd23f', '#ff9f1c', '#ff6f61', '#ff4fd8', '#c77dff'];
const REST = 1.1;
const GLOW = 1.5;

/** Lights the rails of the board: the color tells the level and each fall of the piece makes them glow. */
export function lightRails(rails: readonly ThreeObject[], level: number, glow: number): void {
  for (const rail of rails) {
    const neon = rail?.material;
    if (!neon?.emissive) continue;
    neon.emissive.set(LEVEL_COLORS[(level - 1) % LEVEL_COLORS.length]);
    neon.color.set('#ffffff').lerp(neon.emissive, 0.45 - glow * 0.35);
    neon.emissiveIntensity = REST + GLOW * glow;
  }
}
