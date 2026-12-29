import type { RoomMaterial } from './room-materials.types';

/** Layers of `SURFACE_FRAGMENT`. */
const [LEATHER, CARPET, WALNUT, FABRIC, BRASS] = [0, 1, 2, 3, 4];

/** By the names the Blender script gives them. The colours are the ones it bakes the bounced light with. */
export const ROOM_MATERIALS: Record<string, RoomMaterial> = {
  leather: { tint: [0.105, 0.013, 0.018], layer: LEATHER, repeat: [3.2, 3.2], bump: 0.55, roughness: 0.42, metal: 0 },
  carpet: { tint: [0.024, 0.011, 0.014], layer: CARPET, repeat: [1.6, 1.6], bump: 0.7, roughness: 1, metal: 0 },
  walnut: { tint: [0.15, 0.055, 0.019], layer: WALNUT, repeat: [0.6, 1.7], bump: 0.25, roughness: 0.42, metal: 0 },
  fabric: { tint: [0.037, 0.031, 0.033], layer: FABRIC, repeat: [5, 5], bump: 0.6, roughness: 1, metal: 0 },
  brass: { tint: [0.5, 0.3, 0.11], layer: BRASS, repeat: [2.5, 2.5], bump: 0.12, roughness: 0.34, metal: 1 },
  velvet: { tint: [0.004, 0.004, 0.004], layer: FABRIC, repeat: [6, 6], bump: 0.3, roughness: 1, metal: 0 },
  black: { tint: [0.008, 0.008, 0.009], layer: FABRIC, repeat: [6, 6], bump: 0.2, roughness: 1, metal: 0 },
  plastic: { tint: [0.02, 0.02, 0.022], layer: LEATHER, repeat: [7, 7], bump: 0.25, roughness: 0.55, metal: 0 },
  lamp: { tint: [0.8, 0.7, 0.6], layer: BRASS, repeat: [1, 1], bump: 0, roughness: 1, metal: 0 },
  step: { tint: [0.8, 0.7, 0.6], layer: BRASS, repeat: [1, 1], bump: 0, roughness: 1, metal: 0 },
  curtain: { tint: [0.16, 0.008, 0.012], layer: FABRIC, repeat: [6, 6], bump: 0.35, roughness: 0.95, metal: 0 },
};
