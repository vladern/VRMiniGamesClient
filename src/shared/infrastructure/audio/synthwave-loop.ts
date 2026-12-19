import type { AudioOutput } from './audio-output';

const STEP_MS = 185;
const STEPS_PER_BAR = 8;
/** Frequencies of the arpeggio and the bass of each bar. */
const BARS: { arp: number[]; bass: number }[] = [
  { arp: [220.0, 261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 261.63], bass: 55.0 },
  { arp: [174.61, 220.0, 261.63, 329.63, 392.0, 329.63, 261.63, 220.0], bass: 43.65 },
  { arp: [146.83, 174.61, 220.0, 261.63, 329.63, 261.63, 220.0, 174.61], bass: 73.42 },
  { arp: [196.0, 246.94, 293.66, 392.0, 164.81, 207.65, 246.94, 329.63], bass: 49.0 },
];

/** Background music made note by note. It goes on where it stopped. */
export class SynthwaveLoop {
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;

  constructor(private readonly output: AudioOutput) {}

  start(): void {
    this.timer ??= setInterval(() => this.playStep(), STEP_MS);
  }

  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  private playStep(): void {
    // Skip the beats until the browser lets the audio run.
    if (!this.output.isRunning) return;
    const bar = BARS[Math.floor(this.step / STEPS_PER_BAR) % BARS.length];
    const beat = this.step % STEPS_PER_BAR;
    this.step++;
    const freq = bar.arp[beat];
    const pan = beat % 2 === 0 ? -0.28 : 0.28;
    this.output.play([
      { startFreq: freq, endFreq: freq, duration: 0.155, type: 'triangle', gain: 0.038, pan, filterCutoff: 1350 },
    ]);
    if (beat % 4 !== 0) return;
    this.output.play([
      {
        startFreq: bar.bass,
        endFreq: bar.bass,
        duration: 0.34,
        type: 'sawtooth',
        gain: 0.048,
        pan: 0,
        filterCutoff: 340,
      },
    ]);
  }
}
