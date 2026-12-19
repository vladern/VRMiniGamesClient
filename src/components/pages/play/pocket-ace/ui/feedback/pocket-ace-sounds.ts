import type { SoundPlayer } from '../../../../../../shared/domain/ports/sound-player.port';
import type { PocketAceEvent } from '../../domain/pocket-ace.types';

/** Prototype sounds: the shared synth only, no new audio files yet. */
export class PocketAceSounds {
  constructor(private readonly sound: SoundPlayer) {}

  play(event: PocketAceEvent): void {
    switch (event.type) {
      case 'graze':
        return this.sound.playMove(0);
      case 'enemy-hit':
        return;
      case 'enemy-down':
        return this.sound.playPaddleHit(1, 0, true);
      case 'pickup':
        return this.sound.playLineClear(1);
      case 'overdrive':
        return this.sound.playHardDrop(0);
      case 'wave-start':
        return this.sound.playLineClear(2);
      case 'wave-clear':
        return this.sound.playRotate(0);
      case 'boss-down':
      case 'victory':
        return this.sound.playLineClear(4);
      case 'ship-hit':
        return this.sound.playWallBounce(0);
      case 'gameover':
        return this.sound.playGameOver();
    }
  }
}
