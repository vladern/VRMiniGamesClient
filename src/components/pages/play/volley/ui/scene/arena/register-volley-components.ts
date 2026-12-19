import type { Three } from '../../../../../../shared/aframe/three.types';
import { volleyArenaDefinition } from './volley-arena.aframe';
import { volleyScoreboardDefinition } from './volley-scoreboard.aframe';
import type { AframeGlobal } from './arena.types';

/** Registers the A-Frame components of the arena. Safe to call more than once. */
export function registerVolleyComponents(): void {
  const { AFRAME, THREE } = globalThis as { AFRAME?: AframeGlobal; THREE?: Three };
  if (!AFRAME || !THREE || AFRAME.components['vrmg-volley-arena']) return;
  AFRAME.registerComponent('vrmg-volley-arena', volleyArenaDefinition(THREE));
  AFRAME.registerComponent('vrmg-volley-scoreboard', volleyScoreboardDefinition(THREE));
}
