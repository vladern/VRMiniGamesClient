import type { VoltBowSound, VoltBowSoundPlace } from '../../domain/ports/volt-bow-sounds.port';
import type { VoltBowEvent } from '../../domain/volt-bow.types';

/** How each event sounds, placed where it happens. */
export function soundFor({ type, at, isEyeHit, pull, archer = 0 }: VoltBowEvent, seat = 0): [VoltBowSound, VoltBowSoundPlace] | null {
  const far = at ? Math.hypot(at.x, at.z) : 0;
  const place = at ? { pan: at.x / (Math.abs(at.z) * 0.6 + 1.5), volume: Math.max(0.35, 1 - far / 45) } : {};
  switch (type) {
    case 'shot':
      // The bow of the friend is heard from their side.
      if (archer !== seat) return ['loose', { volume: 0.35, pan: archer ? -0.6 : 0.6, pitch: 0.85 + 0.25 * (pull ?? 1) }];
      return ['loose', { volume: 0.5 + 0.5 * (pull ?? 1), pitch: 0.85 + 0.25 * (pull ?? 1) }];
    case 'gong':
      return ['gong', {}];
    case 'wave':
      return ['horn', {}];
    case 'wave-clear':
      return ['clear', {}];
    case 'hurt':
      return [isEyeHit ? 'crack' : 'clank', place];
    case 'blocked':
      return ['shield', place];
    case 'raider-down':
      return [isEyeHit ? 'crack' : 'wreck', place];
    case 'blast':
      return ['blast', place];
    case 'ground':
      return ['thud', place];
    case 'ricochet':
      return ['ricochet', place];
    case 'lantern-down':
      return ['lantern', place];
    case 'bridge-open':
      return ['bridge', { ...place, volume: 1 }];
    case 'block-drop':
      return ['clank', place];
    case 'block-land':
      return ['slam', { ...place, volume: 1 }];
    case 'gate-hit':
      return ['gate', { ...place, volume: 0.7 }];
    case 'cannon-charge':
      return ['whine', place];
    case 'cannon':
      return ['cannon', { ...place, volume: 1 }];
    case 'frozen':
      return ['freeze', { ...place, volume: 1 }];
    case 'charged':
      return ['charge', {}];
    case 'gameover':
      return ['lost', { volume: 0.7 }];
    // The party of a record comes after the fall of the gate.
    case 'record':
    case 'streak-lost':
      return null;
  }
}
