import type { SoundPlayer } from '../../../../../shared/domain/ports/sound-player.port';
import { prefersReducedMotion } from '../../../../../shared/utils/prefers-reduced-motion';
import { FallClock } from '../domain/fall-clock';
import { musicIntensity } from '../domain/music-intensity';
import type { BlocksMusic } from '../domain/ports/blocks-music.port';
import type { TetrisState } from '../domain/tetris.types';

/** A longer pause between frames, such as a hidden tab, does not make the piece fall several rows. */
const MAX_FRAME_S = 0.1;
const GLOW_S = 0.3;
const ON_BEAT_POINTS = 20;

/** One clock for the falls, the music and the lights. */
export class BlocksRhythm {
  private readonly clock = new FallClock();
  private readonly isStill = prefersReducedMotion();
  private lastTime = 0;

  constructor(
    private readonly sound: SoundPlayer,
    private readonly music: BlocksMusic
  ) {}

  restart(): void {
    this.clock.reset();
  }

  /** Points for a release now: only on the beat. */
  bonus(level: number): number {
    return this.clock.isOnBeat(level) ? ON_BEAT_POINTS : 0;
  }

  /** From 1, right when the piece falls, to 0. */
  get glow(): number {
    return this.isStill ? 0 : Math.max(0, 1 - this.clock.sinceFall / GLOW_S);
  }

  /** Moves the music and tells how many rows the piece falls in this frame. */
  frame(now: number, { level, board, paused, gameOver }: TetrisState, isWaiting: boolean): number {
    const seconds = Math.min(MAX_FRAME_S, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const isRunning = !paused && !gameOver && !isWaiting;
    const falls = isRunning ? this.clock.advance(seconds, level) : 0;
    if (isRunning && this.sound.musicEnabled()) this.music.follow(this.clock.beat, level, musicIntensity(level, board));
    else this.music.hush();
    return falls;
  }
}
