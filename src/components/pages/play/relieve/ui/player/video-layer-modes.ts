import type { VideoLayerMode } from './synthetic-stereo-layer.types';

/** Ways to show the video as a headset layer. The trigger goes through them, to find which ones a browser really draws. */
export const VIDEO_LAYER_MODES: readonly VideoLayerMode[] = [
  { name: '1. Flat screen, 3D', shape: 'quad', stereo: true, lightsRoom: false },
  { name: '2. Curved screen, 3D', shape: 'cylinder', stereo: true, lightsRoom: false },
  { name: '3. Flat screen, 2D', shape: 'quad', stereo: false, lightsRoom: false },
  { name: '4. Curved screen, 2D', shape: 'cylinder', stereo: false, lightsRoom: false },
  { name: '5. Flat screen, 3D, lights the room', shape: 'quad', stereo: true, lightsRoom: true },
];
