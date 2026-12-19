import type { ModelKind, ModelSpec } from './pocket-ace-models.types';

const CENTER = { x: 0, y: 0, z: 0 } as const;

export const MODEL_SPECS: Record<ModelKind, ModelSpec> = {
  // Sized so the red dome matches HITBOX_R, and held by the dome, because it is the only part that can be hit.
  ship: { url: '/models/pocket-ace/ship.glb', sizeM: 0.18, pivot: { x: 0, y: 0.087, z: 0.015 } },
  // Held by the axis of its engine, so its trail leaves the nozzle and it spins straight. Its tall fin puts the box center higher.
  spark: { url: '/models/pocket-ace/spark.glb', sizeM: 0.16, pivot: { x: 0, y: -0.156, z: 0 } },
  bloom: { url: '/models/pocket-ace/bloom.glb', sizeM: 0.32, pivot: CENTER },
  fan: { url: '/models/pocket-ace/fan.glb', sizeM: 0.38, pivot: CENTER },
  scissor: { url: '/models/pocket-ace/scissor.glb', sizeM: 0.48, pivot: CENTER },
  sower: { url: '/models/pocket-ace/sower.glb', sizeM: 0.42, pivot: CENTER },
  warden: { url: '/models/pocket-ace/warden.glb', sizeM: 0.48, pivot: CENTER },
  mine: { url: '/models/pocket-ace/mine.glb', sizeM: 0.13, pivot: CENTER },
  pod: { url: '/models/pocket-ace/pod.glb', sizeM: 0.24, pivot: CENTER },
  plate: { url: '/models/pocket-ace/plate.glb', sizeM: 0.25, pivot: CENTER },
  hive: { url: '/models/pocket-ace/hive.glb', sizeM: 0.7, pivot: CENTER },
  prism: { url: '/models/pocket-ace/prism.glb', sizeM: 0.7, pivot: CENTER },
  reactor: { url: '/models/pocket-ace/reactor.glb', sizeM: 0.7, pivot: CENTER },
  charge: { url: '/models/pocket-ace/charge.glb', sizeM: 0.09, pivot: CENTER },
};
