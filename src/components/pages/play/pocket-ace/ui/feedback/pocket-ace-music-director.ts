import type { SoundPlayer } from '../../../../../../shared/domain/ports/sound-player.port';
import type { PocketAceState } from '../../domain/pocket-ace.types';
import type { PocketAceMusic } from '../../domain/ports/pocket-ace-audio.port';
import { fightLevel, trackFor } from './track-for';

/** Picks the song and its intensity for each moment. */
export class PocketAceMusicDirector {
  constructor(
    private readonly sound: SoundPlayer,
    private readonly music: PocketAceMusic
  ) {}

  sync(state: PocketAceState, isPaused: boolean): void {
    if (!this.sound.musicEnabled() || state.status === 'gameover') {
      this.music.stop(state.status === 'gameover' ? 1.5 : 0.4);
      return;
    }
    this.music.setIntensity(isPaused ? 0 : fightLevel(state));
    const { now, next } = trackFor(state);
    this.music.play(now, next);
  }

  levels(count: number): readonly number[] | null {
    return this.music.levels(count);
  }

  dispose(): void {
    this.music.dispose();
  }
}
