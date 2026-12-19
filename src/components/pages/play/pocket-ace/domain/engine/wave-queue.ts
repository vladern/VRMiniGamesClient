import type { EnemyKind, WaveSpec } from '../pocket-ace.types';
import type { QueuedSpawn } from './wave-queue.types';

/** Every enemy of a wave with the second it appears at, in order. */
export function waveQueue(wave: WaveSpec, startS: number): QueuedSpawn[] {
  const queue: { kind: EnemyKind; atS: number }[] = [];
  for (const group of wave.groups) {
    for (let i = 0; i < group.count; i++) queue.push({ kind: group.kind, atS: startS + group.delayS + i * group.everyS });
  }
  return queue.sort((a, b) => a.atS - b.atS);
}
