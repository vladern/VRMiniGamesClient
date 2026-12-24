import type { SoundPlayer } from '../../../../../../shared/domain/ports/sound-player.port';
import { waveSpecFor } from '../../domain/ablast-waves';
import type { AblastState } from '../../domain/ablast.types';
import type { AblastMusic } from '../../domain/ports/music-player.port';
import { bossTrack, musicIntensity } from '../scene/ablast-sectors';
import { SECTORS } from '../scene/ablast-sectors.constants';

/** Picks the track and its intensity for each moment of the campaign. */
export class AblastMusicDirector {
  constructor(
    private readonly sound: SoundPlayer,
    private readonly music: AblastMusic
  ) {}

  sync(state: AblastState, isPaused = false): void {
    if (isPaused || !this.sound.musicEnabled() || state.status === 'menu' || state.status === 'gameover') {
      this.music.stop(state.status === 'gameover' ? 1.5 : 0.4);
      return;
    }
    if (state.status === 'victory') {
      this.music.setIntensity(1);
      this.music.play('victory');
      return;
    }
    const spec = waveSpecFor(state.wave, state.maxWaves);
    const boss = spec.kind === 'boss' ? spec.roster[0] : null;
    // The finale is left to the explosions.
    if (boss && state.enemies.length === 0 && state.waveEnemiesLeft === 0) {
      this.music.stop(0.8);
      return;
    }
    this.music.setIntensity(musicIntensity(state));
    if (boss) {
      this.music.play(bossTrack(boss), state.wave >= state.maxWaves ? 'victory' : SECTORS[state.sector + 1]?.track);
    } else {
      const nextBoss = state.sector === SECTORS.length - 1 ? 'hive' : 'brute';
      this.music.play(SECTORS[state.sector].track, bossTrack(nextBoss));
    }
  }

  dispose(): void {
    this.music.dispose();
  }
}
