import type { Cell, Reactivity } from '../../domain/ports/reactivity.port';
import type { SoundPlayer } from '../../domain/ports/sound-player.port';
import { AudioOutput } from './audio-output';
import { playCheer } from './crowd-cheer';
import type { Note } from './note.types';
import { readPreference, writePreference } from './sound-preferences';
import * as recipes from './sound-recipes';
import { SynthwaveLoop } from './synthwave-loop';

const SFX_KEY = 'vrmg_sfx_enabled';
const MUSIC_KEY = 'vrmg_music_enabled';

/** Synthesized effects and music, with the switches of the player. */
export class WebAudioSoundPlayer implements SoundPlayer {
  readonly sfxEnabled: Cell<boolean>;
  readonly musicEnabled: Cell<boolean>;
  readonly sceneActive: Cell<boolean>;
  readonly musicPlaying: Cell<boolean>;
  private readonly output = new AudioOutput();
  private readonly music = new SynthwaveLoop(this.output);

  constructor({ cell }: Reactivity) {
    this.sfxEnabled = cell(readPreference(SFX_KEY, true));
    this.musicEnabled = cell(readPreference(MUSIC_KEY, true));
    this.sceneActive = cell(false);
    this.musicPlaying = cell(false);
    this.unlockOnFirstGesture();
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => this.syncMusic());
  }

  unlockAudio(): void {
    this.output.wake();
    this.syncMusic();
  }

  toggleSfx(): void {
    const enabled = !this.sfxEnabled();
    this.sfxEnabled.set(enabled);
    writePreference(SFX_KEY, enabled);
    if (!enabled) return;
    this.unlockAudio();
    this.playMove(0);
  }

  toggleMusic(): void {
    const enabled = !this.musicEnabled();
    this.musicEnabled.set(enabled);
    writePreference(MUSIC_KEY, enabled);
    if (enabled) this.unlockAudio();
    this.syncMusic();
  }

  setSceneActive(active: boolean): void {
    this.sceneActive.set(active);
    this.syncMusic();
  }

  playThreatWarning(pan = 0, urgency = 0.5): void {
    this.play(recipes.threatWarning(pan, urgency));
  }

  playMove(pan = 0): void {
    this.play(recipes.move(pan));
  }

  playRotate(pan = 0): void {
    this.play(recipes.rotate(pan));
  }

  playSoftDrop(pan = 0): void {
    this.play(recipes.softDrop(pan));
  }

  playHardDrop(pan = 0): void {
    this.play(recipes.hardDrop(pan));
  }

  playLineClear(linesCount: number): void {
    this.play(recipes.lineClear(linesCount));
  }

  playPaddleHit(rally: number, pan = 0, isPlayer = true): void {
    this.play(recipes.paddleHit(rally, pan, isPlayer));
  }

  playWallBounce(pan = 0): void {
    this.play(recipes.wallBounce(pan));
  }

  playScore(playerScored: boolean): void {
    this.play(recipes.score(playerScored));
  }

  playCrowdCheer(intensity = 1): void {
    const context = this.sfxEnabled() ? this.output.wake() : null;
    if (context) playCheer(context, this.output.noise(context), intensity);
  }

  playGameOver(): void {
    this.play(recipes.gameOver());
  }

  playSocialPing(isEmote = false): void {
    this.play(recipes.socialPing(isEmote));
  }

  private play(notes: Note[]): void {
    if (this.sfxEnabled()) this.output.play(notes);
  }

  /** Browsers only let audio start from a click, a touch or a key. */
  private unlockOnFirstGesture(): void {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    const unlock = (): void => {
      this.unlockAudio();
      if (!this.output.isRunning) return;
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    // Never passive: Zone.js shares one listener per event, so the games could not call preventDefault() on keys.
    window.addEventListener('keydown', unlock);
  }

  private syncMusic(): void {
    const isHidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
    const shouldPlay = !isHidden && this.musicEnabled() && this.sceneActive() && this.output.open() !== null;
    if (shouldPlay) this.music.start();
    else this.music.stop();
    this.musicPlaying.set(shouldPlay);
  }
}
