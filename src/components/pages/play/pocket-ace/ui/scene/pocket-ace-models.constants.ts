import type { ModelKind, ModelSpec } from './pocket-ace-models.types';

const CENTER = { x: 0, y: 0, z: 0 } as const;

export const MODEL_SPECS: Record<ModelKind, ModelSpec> = {
  // Sized so the red dome matches HITBOX_R, and held by the dome, because it is the only part that can be hit.
  ship: { url: '/models/pocket-ace/ship.glb', sizeM: 0.18, pivot: { x: 0, y: 0.087, z: 0.015 } },
  spark: { url: '/models/pocket-ace/spark.glb', sizeM: 0.16, pivot: CENTER },
  bloom: { url: '/models/pocket-ace/bloom.glb', sizeM: 0.32, pivot: CENTER },
  fan: { url: '/models/pocket-ace/fan.glb', sizeM: 0.38, pivot: CENTER },
  hive: { url: '/models/pocket-ace/hive.glb', sizeM: 1, pivot: CENTER },
  charge: { url: '/models/pocket-ace/charge.glb', sizeM: 0.09, pivot: CENTER },
};
