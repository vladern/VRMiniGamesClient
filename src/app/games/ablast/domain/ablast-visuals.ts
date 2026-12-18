import type { AblastEnemy, AblastEnemyType } from './ablast.engine';

/** "Neon Orbit" palette, shared by the A-Frame scene, the 2D canvas and the page CSS. */
export const ABLAST_NEON = {
  cyan: '#00f5d4',
  laser: '#38e8ff',
  amber: '#ffb703',
  orange: '#ff7a1a',
  magenta: '#ff2e97',
  violet: '#9b5de5',
  danger: '#ff4d6d',
  space: '#05070f',
} as const;

export interface EnemyLook {
  /** `gltf-model` value for the drone mesh. */
  model: string;
  /** Uniform scale applied to the ~1 m image-to-3D drone so it matches the engine hit radius. */
  scale: number;
  /** Accent used for the hologram halo, 2D sprite rim and kill explosion. */
  accent: string;
}

const DRONE = 'url(/models/ablast/drone.glb)';
const BRUTE = 'url(/models/ablast/brute.glb)';
const WARDEN = 'url(/models/ablast/warden.glb)';
const HIVE = 'url(/models/ablast/hive.glb)';

const LOOKS: Record<AblastEnemyType, EnemyLook> = {
  scout: { model: DRONE, scale: 1.35, accent: ABLAST_NEON.amber },
  striker: { model: DRONE, scale: 1.15, accent: ABLAST_NEON.magenta },
  heavy: { model: BRUTE, scale: 1.55, accent: ABLAST_NEON.orange },
  node: { model: DRONE, scale: 0.85, accent: ABLAST_NEON.violet },
  diver: { model: DRONE, scale: 1, accent: ABLAST_NEON.danger },
  brute: { model: BRUTE, scale: 2.5, accent: ABLAST_NEON.orange },
  warden: { model: WARDEN, scale: 2.8, accent: ABLAST_NEON.violet },
  hive: { model: HIVE, scale: 3.1, accent: ABLAST_NEON.magenta },
};

export function enemyLook(type: AblastEnemyType): EnemyLook {
  return LOOKS[type] ?? LOOKS.scout;
}

/** Halo ring material around a drone: white on hit, red while charging, otherwise a faint type accent. */
export function enemyHaloMaterial(enemy: Pick<AblastEnemy, 'type' | 'hitFlash' | 'isCharging'>): string {
  const color = enemy.hitFlash > 0 ? '#ffffff' : enemy.isCharging ? ABLAST_NEON.danger : enemyLook(enemy.type).accent;
  const opacity = enemy.hitFlash > 0 ? 0.95 : enemy.isCharging ? 0.9 : 0.35;
  return `color: ${color}; emissive: ${color}; emissiveIntensity: 1; shader: flat; side: double; transparent: true; opacity: ${opacity}; depthWrite: false`;
}

export interface ExplosionRings {
  /** Hot core ring (explosion color). */
  core: { radiusInner: number; radiusOuter: number; opacity: number };
  /** Outer cyan shock ring that expands faster and fades sooner. */
  shock: { radiusInner: number; radiusOuter: number; opacity: number };
}

/** Two expanding rings per explosion; `t` is age / maxAge clamped to [0, 1]. */
export function explosionRings(age: number, maxAge: number, scale: number): ExplosionRings {
  const t = maxAge > 0 ? Math.min(1, Math.max(0, age / maxAge)) : 1;
  const ease = 1 - (1 - t) * (1 - t);
  return {
    core: {
      radiusInner: round(0.22 + ease * scale * 0.85),
      radiusOuter: round(0.32 + ease * scale * 1.05),
      opacity: round(1 - t),
    },
    shock: {
      radiusInner: round(0.3 + ease * scale * 1.6),
      radiusOuter: round(0.38 + ease * scale * 1.75),
      opacity: round(Math.max(0, 1 - t * 1.6)),
    },
  };
}

function round(v: number): number {
  return Math.round(v * 1000) / 1000;
}
