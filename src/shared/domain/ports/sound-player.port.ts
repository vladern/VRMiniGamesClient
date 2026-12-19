import type { ReadCell } from './reactivity.port';

/** Arcade sound effects and background music. `pan` goes from -1 (left) to 1 (right). */
export interface SoundPlayer {
  readonly sfxEnabled: ReadCell<boolean>;
  readonly musicEnabled: ReadCell<boolean>;
  unlockAudio(): void;
  toggleSfx(): void;
  toggleMusic(): void;
  setSceneActive(active: boolean): void;
  playThreatWarning(pan?: number, urgency?: number): void;
  playMove(pan?: number): void;
  playRotate(pan?: number): void;
  playSoftDrop(pan?: number): void;
  playHardDrop(pan?: number): void;
  playLineClear(linesCount: number): void;
  playPaddleHit(rally: number, pan?: number, isPlayer?: boolean): void;
  playWallBounce(pan?: number): void;
  playScore(playerScored: boolean): void;
  playCrowdCheer(intensity?: number): void;
  playGameOver(): void;
  playSocialPing(isEmote?: boolean): void;
}
