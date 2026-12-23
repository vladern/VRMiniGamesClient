export interface EnemyLook {
  /** `gltf-model` value for the drone mesh. */
  model: string;
  /** Uniform scale applied to the ~1 m model so it matches the engine hit radius. */
  scale: number;
  /** Accent used for the hologram halo, 2D sprite rim and kill explosion. */
  accent: string;
}
