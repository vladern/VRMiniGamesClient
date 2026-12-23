import type { VoltBowSample } from '../../domain/ports/volt-bow-audio.port';
import type { VoltBowSound } from '../../domain/ports/volt-bow-sounds.port';
import type { RaiderKind } from '../../domain/volt-bow.types';

export const STEP_OF: Record<RaiderKind, VoltBowSample> = { grunt: 'paw', guard: 'boot', brute: 'stomp' };

/** Sounds with a recording; the synth plays them until it is ready. */
export const RECORDED: Partial<Record<VoltBowSound, VoltBowSample>> = { horn: 'horn', clear: 'clear', lost: 'lost', won: 'won', gate: 'gate', whine: 'whine', cannon: 'cannon', freeze: 'freeze' };
