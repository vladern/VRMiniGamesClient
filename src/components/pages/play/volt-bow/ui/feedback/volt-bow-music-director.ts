import type { SoundPlayer } from '../../../../../../shared/domain/ports/sound-player.port';
import type { VoltBowMusic } from '../../domain/ports/volt-bow-audio.port';
import type { VoltBowState } from '../../domain/volt-bow.types';
import { fightLevel, trackFor } from './fight-level';

/** Picks the song and its strength for each moment. */
export class VoltBowMusicDirector {
  constructor(
    private readonly sound: Pick<SoundPlayer, 'musicEnabled'>,
    private readonly music: VoltBowMusic
  ) {}

  sync(state: VoltBowState, isPaused: boolean): void {
    const isOver = state.status === 'gameover' || state.status === 'victory';
    if (isOver || !this.sound.musicEnabled()) return this.music.stop(isOver ? 1.2 : 0.4);
    this.music.setIntensity(isPaused ? 0 : fightLevel(state));
    const { now, next } = trackFor(state);
    this.music.play(now, next);
  }

  hush(): void {
    this.music.stop(0.2);
  }
}
