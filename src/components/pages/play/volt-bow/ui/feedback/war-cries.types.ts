import type { VoltBowSample } from '../../domain/ports/volt-bow-audio.port';
import type { Vec3 } from '../../domain/volt-bow.types';

export interface WarCry {
  sample: VoltBowSample;
  raider: number;
  at: Vec3;
}
