import type { RaiderKind, WaveSpec } from '../volt-bow.types';

/** The raiders of a wave in the order they come out: mixed, with the heavy ones towards the end. */
export function waveQueue({ raiders }: WaveSpec): RaiderKind[] {
  const places = raiders.flatMap(({ kind, count }) =>
    Array.from({ length: count }, (_, i) => ({ kind, at: (i + (kind === 'brute' ? 1 : 0.5)) / count }))
  );
  return places.sort((a, b) => a.at - b.at).map(({ kind }) => kind);
}
