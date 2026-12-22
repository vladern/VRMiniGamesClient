import type { SceneLayout, ScreenKind } from './tetris-scene-layout.types';

/** `rig` lifts the camera, which sits 1.6 m above it. `fov` is ignored inside a headset. */
const LAYOUTS: Record<ScreenKind, SceneLayout> = {
  desktop: {
    rig: '0 0.75 0.35',
    fov: 80,
    sidePanels: true,
    next: { position: '1.85 1.88 -3.95', rotation: '0 -28 0', scale: '1 1 1' },
    rival: { position: '-2.48 2.38 -4.25', rotation: '0 26 0', scale: '1 1 1' },
  },
  // The board fills the height; a wide screen still has room for the side panels.
  tablet: {
    rig: '0 1.13 0.35',
    fov: 60,
    sidePanels: true,
    next: { position: '1.85 1.88 -3.95', rotation: '0 -28 0', scale: '1 1 1' },
    rival: { position: '-2.48 2.38 -4.25', rotation: '0 26 0', scale: '1 1 1' },
  },
  // Almost square: only the next piece and a small rival board fit beside the board.
  phone: {
    rig: '0 1.13 0.35',
    fov: 57,
    sidePanels: false,
    next: { position: '1.78 3.6 -4.3', rotation: '0 -12 0', scale: '0.78 0.78 0.78' },
    rival: { position: '-1.8 2.9 -4.4', rotation: '0 8 0', scale: '0.56 0.56 0.56' },
  },
};

export function sceneLayout(screen: ScreenKind): SceneLayout {
  return LAYOUTS[screen];
}

/** Same breakpoints as the page styles. */
export function currentScreen(): ScreenKind {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'desktop';
  if (window.matchMedia('(max-width: 680px)').matches) return 'phone';
  return window.matchMedia('(max-width: 880px)').matches ? 'tablet' : 'desktop';
}
