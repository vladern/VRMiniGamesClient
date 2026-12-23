import { WAVES } from '../volt-bow.constants';
import type { WaveSpec } from '../volt-bow.types';

const ROUTES = ['ramp', 'bridge', 'canal'] as const;

/** Any wave, from 1. The first ones are written by hand to teach the game; the rest never end and take turns: a pack of dogs, a wall of shields and a siege. */
export function waveSpec(wave: number): WaveSpec {
  const written = WAVES[wave - 1];
  if (written) return written;
  const past = wave - WAVES.length;
  const everyS = Math.max(4.5, 8.4 - past * 0.25);
  const group = Math.min(6, 3 + Math.floor(past / 3));
  const rest = { everyS, lanterns: 2, routes: ROUTES };
  switch (past % 3) {
    case 1:
      return { ...rest, group: group + 1, raiders: [{ kind: 'grunt', count: upTo(36, 20 + past) }] };
    case 2:
      return { ...rest, group, raiders: [{ kind: 'grunt', count: upTo(14, 6 + past) }, { kind: 'guard', count: upTo(18, 8 + past) }, { kind: 'brute', count: 1 }] };
    default:
      return { ...rest, group, raiders: [{ kind: 'grunt', count: upTo(18, 9 + past) }, { kind: 'guard', count: upTo(8, 4 + Math.floor(past / 3)) }, { kind: 'brute', count: upTo(6, 2 + Math.floor(past / 3)) }] };
  }
}

/** How much faster the raiders of a wave run. It has no top, so every run ends some day. */
export const rushOf = (wave: number): number => 1 + wave * 0.02;

const upTo = (most: number, count: number): number => Math.min(most, count);
