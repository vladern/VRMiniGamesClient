import type { LayeredMusic } from '../../../../../../shared/domain/ports/layered-music.port';

export type AblastTrack = 'orbit' | 'foundry' | 'hive' | 'boss' | 'final' | 'victory';

/** Campaign soundtrack that gets more intense with the fight. */
export type AblastMusic = LayeredMusic<AblastTrack>;
