import type { SoundPlayer } from '../../../../../../shared/domain/ports/sound-player.port';
import type { AblastWeaponId } from '../../domain/ablast-weapons.types';
import type { AblastEvent } from '../../domain/ablast.types';
import { enemyShotClip } from './enemy-shot-clip';

const FOLDER = '/ablast/sounds/';
/** Each weapon fires the same clip at its own pitch. */
const GUN_PITCH: Record<AblastWeaponId, number> = { pulse: 1, spread: 0.72, rapid: 1.4, rail: 0.5 };

/** Sound of every game event: recorded clips, plus the shared synth for the rest. */
export class AblastSounds {
  constructor(private readonly sound: SoundPlayer) {}

  play(event: AblastEvent): void {
    switch (event.type) {
      case 'shoot':
        return this.clip('gun', 0.45, GUN_PITCH[event.weapon ?? 'pulse']);
      case 'enemy-shoot':
        return this.clip(enemyShotClip(event.enemyType), 0.4);
      case 'enemy-hit':
        return this.sound.playPaddleHit(1, 0, true);
      case 'bullet-intercept':
        return this.clip('hitbullet', 0.65);
      case 'boss-deflect':
        return this.clip('hitbullet', 0.3);
      case 'enemy-kill':
        return this.clip(`explosion${Math.floor(Math.random() * 4)}`, 0.7);
      case 'dive':
        return this.clip('enemy2shoot', 0.5, 1.6);
      case 'bomb-blast':
        return this.clip('explosion0', 0.9, 0.7);
      case 'gun-webbed':
        return this.clip('hitwall', 0.8, 0.55);
      case 'gun-freed':
        return this.clip('hitwall', 0.6, 1.5);
      case 'deflect':
        return this.clip('hitbullet', 0.75, 1.5);
      case 'deflector-break':
        return this.clip('hitwall', 0.9, 0.6);
      case 'boss-intro':
        return this.clip('explosion3', 0.8, 0.5);
      case 'boss-open':
        return this.clip('hitwall', 0.9, 0.8);
      case 'boss-close':
        return this.clip('hitwall', 0.6, 0.4);
      case 'boss-phase':
        return this.sound.playLineClear(4);
      case 'boss-kill':
        this.clip('explosion0', 0.9);
        return this.sound.playLineClear(4);
      case 'finale':
        return this.clip('explosion3', 1, 0.45);
      case 'victory':
        return this.clip('explosion1', 0.8, 0.7);
      case 'pickup':
        return this.sound.playLineClear(3);
      case 'weapon-expire':
        return this.sound.playRotate();
      case 'wave-clear':
        return this.sound.playLineClear(2);
      case 'player-hit':
      case 'gameover':
        return this.clip('hurt', 0.8);
    }
  }

  private clip(name: string, volume: number, rate = 1): void {
    if (!this.sound.sfxEnabled() || typeof Audio === 'undefined') return;
    try {
      const audio = new Audio(`${FOLDER}${name}.ogg`);
      audio.volume = volume;
      audio.preservesPitch = false;
      audio.playbackRate = rate;
      void audio.play().catch(() => undefined);
    } catch {
      // The game goes on without the sound.
    }
  }
}
