export interface EnemyLook {
  /** `gltf-model` value for the drone mesh. */
  model: string;
  /** Uniform scale applied to the ~1 m model so it matches the engine hit radius. */
  scale: number;
  /** Accent used for the hologram halo, 2D sprite rim and kill explosion. */
  accent: string;
}

export interface ExplosionRings {
  /** Hot core ring (explosion color). */
  core: { radiusInner: number; radiusOuter: number; opacity: number };
  /** Outer cyan shock ring that expands faster and fades sooner. */
  shock: { radiusInner: number; radiusOuter: number; opacity: number };
}
