import { HANDHELD_QUERY, HANDHELD_WIDE_QUERY } from '../../../../../shared/gameboy-shell/handheld.constants';
import type { SceneLayout, ScreenKind } from './tetris-scene-layout.types';

/** `rig` lifts the camera, which sits 1.6 m above it. `fov` is ignored inside a headset. */
const LAYOUTS: Record<ScreenKind, SceneLayout> = {
  desktop: {
    rig: '0 0.75 0.35',
    fov: 80,
    sidePanels: true,
    next: { position: '2.1 1.88 -3.95', rotation: '0 -28 0', scale: '1 1 1' },
    rival: { position: '-2.6 2.3 -4.25', rotation: '0 26 0', scale: '1 1 1' },
  },
  // The board and the neon sign fill the height; a wide screen still has room for the side panels.
  tablet: {
    rig: '0 1.42 0.35',
    fov: 65,
    sidePanels: true,
    next: { position: '2.1 1.88 -3.95', rotation: '0 -28 0', scale: '1 1 1' },
    rival: { position: '-2.6 2.3 -4.25', rotation: '0 26 0', scale: '1 1 1' },
  },
  // Almost square: only the next piece and a small rival board fit beside the board.
  phone: {
    rig: '0 1.42 0.35',
    fov: 65,
    sidePanels: false,
    next: { position: '2.02 3.2 -4.3', rotation: '0 -12 0', scale: '0.78 0.78 0.78' },
    rival: { position: '-1.97 2.6 -4.4', rotation: '0 8 0', scale: '0.33 0.33 0.33' },
  },
};

export function sceneLayout(screen: ScreenKind): SceneLayout {
  return LAYOUTS[screen];
}

/** Same breakpoints as the page styles. */
export function currentScreen(): ScreenKind {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'desktop';
  if (window.matchMedia(HANDHELD_WIDE_QUERY).matches) return 'tablet';
  if (window.matchMedia(HANDHELD_QUERY).matches) return 'phone';
  return window.matchMedia('(max-width: 880px)').matches ? 'tablet' : 'desktop';
}
