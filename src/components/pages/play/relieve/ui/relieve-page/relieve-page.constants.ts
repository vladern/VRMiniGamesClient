import type { CinemaOptions } from '../player/cinema.types';

export const DEFAULT_OPTIONS: CinemaOptions = {
  engine: 'own',
  variant: 'fp16',
  depthSide: 280,
  maxMapsPerSecond: 15,
  intensity: 0.4,
  swapEyes: false,
  sharp: true,
  minutes: 20,
};

export const ENGINES = [
  { id: 'own', title: 'Relieve 3D', description: 'Our own AI works out the depth of the picture.' },
  { id: 'browser', title: 'Browser 3D', description: 'The automatic 3D of the Meta Quest browser, version 158 or later.' },
  { id: 'flat', title: '2D only', description: 'The cinema without any conversion, to compare.' },
] as const;

export const VARIANTS = [
  { id: 'fp16', label: '16-bit (50 MB)' },
  { id: 'q4f16', label: 'Compressed (19 MB)' },
  { id: 'fp32', label: '32-bit (99 MB)' },
] as const;

export const DEPTH_SIDES = [196, 224, 252, 280, 336, 392] as const;
export const MAP_RATES = [
  { value: 12, label: '12' },
  { value: 15, label: '15' },
  { value: 24, label: '24' },
  { value: 60, label: 'No limit' },
] as const;
export const DURATIONS = [1, 5, 20] as const;
