import { GHOST_BOX } from './ghost-box.aframe';
import { HOLO_BEAM } from './holo-beam.aframe';
import { registerMaterialComponent } from './material-component';
import { NEON_BOX } from './neon-box.aframe';
import { NEON_TINT } from './neon-tint.aframe';
import { PEDESTAL_LIT } from './pedestal-lit.aframe';
import { QUAD_GRID } from './quad-grid.aframe';
import type { AframeApi } from './tetris-aframe.types';

/** Registers the materials of the Blocks scene. Safe to call more than once. */
export function registerTetrisComponents(): void {
  const aframe = (globalThis as { AFRAME?: AframeApi }).AFRAME;
  if (!aframe?.THREE) return;
  registerMaterialComponent(aframe, NEON_TINT);
  registerMaterialComponent(aframe, NEON_BOX);
  registerMaterialComponent(aframe, GHOST_BOX);
  registerMaterialComponent(aframe, QUAD_GRID);
  registerMaterialComponent(aframe, HOLO_BEAM);
  registerMaterialComponent(aframe, PEDESTAL_LIT);
}
