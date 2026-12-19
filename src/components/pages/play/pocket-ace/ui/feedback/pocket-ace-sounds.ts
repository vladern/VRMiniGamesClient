import type { SoundPlayer } from '../../../../../../shared/domain/ports/sound-player.port';
import type { PocketAceEvent, Vec3 } from '../../domain/pocket-ace.types';
import type { PocketAceSamples } from '../../domain/ports/pocket-ace-audio.port';
import { sampleFor } from './sample-for';

/** Plays the sound of each event: its recorded sample, or a note of the shared synth while there is none. */
export class PocketAceSounds {
  constructor(
    private readonly sound: SoundPlayer,
    private readonly samples: PocketAceSamples
  ) {}

  play(event: PocketAceEvent, head: Vec3): void {
    if (!this.sound.sfxEnabled()) return;
    const sample = sampleFor(event);
    const pan = event.at ? (event.at.x - head.x) / 1.5 : 0;
    if (sample && !this.samples.play(sample, pan)) this.playNote(event.type, pan);
  }

  private playNote(type: PocketAceEvent['type'], pan: number): void {
    switch (type) {
      case 'graze':
        return this.sound.playMove(pan);
      case 'enemy-down':
        return this.sound.playPaddleHit(1, pan, true);
      case 'laser':
        return this.sound.playThreatWarning(pan, 0.8);
      case 'pickup':
        return this.sound.playLineClear(1);
      case 'overdrive':
      case 'bomb':
        return this.sound.playHardDrop(0);
      case 'wave-start':
        return this.sound.playLineClear(2);
      case 'wave-clear':
        return this.sound.playRotate(0);
      case 'boss-down':
        return this.sound.playLineClear(4);
      case 'ship-hit':
        return this.sound.playWallBounce(0);
      case 'gameover':
        return this.sound.playGameOver();
    }
  }
}
