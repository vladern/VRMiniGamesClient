import type { CinemaOptions } from '../player/cinema.types';

export const DEFAULT_OPTIONS: CinemaOptions = {
  variant: 'fp16',
  depthSide: 196,
  batch: 16,
  maxMapsPerSecond: 15,
  aheadSeconds: 60,
  aheadMapsPerSecond: 5,
  intensity: 0.4,
  swapEyes: false,
  filmLayer: 'stereo-left-right',
  minutes: 20,
};

export const FILM_LAYERS = [
  { id: 'stereo-left-right', label: 'On' },
  { id: 'stereo-top-bottom', label: 'On, second way' },
  { id: 'off', label: 'Off' },
] as const;

export const VARIANTS = [
  { id: 'fp16', label: '16-bit (50 MB)' },
  { id: 'fp32', label: '32-bit (99 MB)' },
] as const;

export const DEPTH_SIDES = [196, 224, 252, 280, 336, 392] as const;
export const BATCHES = [16, 4, 1] as const;
export const MAP_RATES = [
  { value: 12, label: '12' },
  { value: 15, label: '15' },
  { value: 24, label: '24' },
  { value: 60, label: 'No limit' },
] as const;
export const AHEAD_TIMES = [
  { value: 60, label: 'Up to 1 minute' },
  { value: 20, label: 'Up to 20 seconds' },
  { value: 0, label: 'Nothing, all while it plays' },
] as const;
export const AHEAD_RATES = [3, 5, 8] as const;
export const DURATIONS = [1, 5, 20] as const;
