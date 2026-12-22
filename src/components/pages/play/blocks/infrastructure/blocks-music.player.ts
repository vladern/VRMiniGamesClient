import type { BlocksMusic } from '../domain/ports/blocks-music.port';
import { bpmOf, fallsOn, stepSeconds } from '../domain/fall-pattern';
import { BeatClock } from './beat-clock';
import { STEPS_PER_BEAT } from './blocks-song.constants';
import { BlocksSynth } from './blocks-synth';

const VOLUME = 0.8;
/** Notes are handed to the browser this early, so a slow frame does not delay them. */
const AHEAD_S = 0.15;
/** A note later than this is skipped: it would sound off the beat. */
const LATE_S = 0.03;
/** Sixteenths that a small jump of the clock may repeat. */
const REPEATED_STEPS = 4;
const MAX_LATENCY_S = 0.1;
/** Time between two attempts to unlock the sound. */
const RETRY_MS = 500;

/** Plays the song in time with the beats of the game. */
export class BlocksMusicPlayer implements BlocksMusic {
  private ctx: AudioContext | null = null;
  private synth: BlocksSynth | null = null;
  private readonly clock = new BeatClock();
  private step = 0;
  private intensity = -1;
  private isAudible = false;
  private lastTry = -RETRY_MS;

  wake(): void {
    if (!this.ctx && typeof AudioContext !== 'undefined') {
      this.ctx = new AudioContext();
      this.synth = new BlocksSynth(this.ctx);
      this.synth.output.gain.value = 0;
    }
    void this.ctx?.resume().catch(() => undefined);
  }

  follow(beat: number, level: number, intensity: number): void {
    if (this.ctx?.state !== 'running') this.retry();
    const { ctx, synth } = this;
    if (!ctx || !synth || ctx.state !== 'running') return;
    this.fade(true);
    // The beat has to be heard, not sent, when the game says so.
    const latencyS = Math.min(MAX_LATENCY_S, ctx.outputLatency || 0);
    if (this.clock.sync(beat, bpmOf(level), ctx.currentTime - latencyS)) this.jumpTo(beat);
    if (Math.abs(intensity - this.intensity) > 0.01) {
      synth.setIntensity(intensity, ctx.currentTime, intensity > this.intensity);
      this.intensity = intensity;
    }
    for (;;) {
      const at = this.clock.timeOf(this.step / STEPS_PER_BEAT);
      if (at > ctx.currentTime + AHEAD_S) return;
      if (at > ctx.currentTime - LATE_S) {
        synth.playStep(this.step, Math.max(at, ctx.currentTime), stepSeconds(level), fallsOn(this.step, level));
      }
      this.step += 1;
    }
  }

  hush(): void {
    this.fade(false);
    this.clock.reset();
  }

  dispose(): void {
    this.hush();
    const { ctx } = this;
    this.ctx = null;
    this.synth = null;
    if (ctx) setTimeout(() => void ctx.close().catch(() => undefined), 400);
  }

  /**
   * The press that enters VR may come too early to unlock the sound, and inside the headset the page gets no more
   * presses. Once the player has touched the page, the browser accepts it at any moment.
   */
  private retry(): void {
    const now = performance.now();
    if (now - this.lastTry < RETRY_MS || !navigator.userActivation?.hasBeenActive) return;
    this.lastTry = now;
    this.wake();
  }

  private jumpTo(beat: number): void {
    const step = Math.ceil(beat * STEPS_PER_BEAT);
    const isSmall = step < this.step && this.step - step <= REPEATED_STEPS && step > 0;
    if (!isSmall) this.step = step;
  }

  private fade(isAudible: boolean): void {
    if (!this.ctx || !this.synth || this.isAudible === isAudible) return;
    this.isAudible = isAudible;
    const { gain } = this.synth.output;
    gain.cancelScheduledValues(this.ctx.currentTime);
    gain.setTargetAtTime(isAudible ? VOLUME : 0, this.ctx.currentTime, isAudible ? 0.03 : 0.12);
  }
}
