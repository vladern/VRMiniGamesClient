import type { Note } from './note.types';
import { scheduleNote } from './schedule-note';
import type { AudioGlobals } from './audio-output.types';

const NOISE_SECONDS = 2;

/** The speakers, through one Web Audio context that browsers keep suspended until the player does something. */
export class AudioOutput {
  private context: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  get isRunning(): boolean {
    return this.context?.state === 'running';
  }

  /** The context, waking it up if needed. Null where there is no Web Audio. */
  wake(): AudioContext | null {
    const context = this.open();
    if (context?.state === 'suspended') void context.resume();
    return context;
  }

  open(): AudioContext | null {
    if (this.context) return this.context;
    const { AudioContext: Standard, webkitAudioContext } = globalThis as AudioGlobals;
    const Context = Standard ?? webkitAudioContext;
    if (!Context) return null;
    try {
      this.context = new Context();
    } catch {
      return null;
    }
    return this.context;
  }

  play(notes: Note[]): void {
    const context = this.wake();
    if (!context) return;
    for (const note of notes) scheduleNote(context, note);
  }

  /** White noise, created once and reused. */
  noise(context: AudioContext): AudioBuffer {
    if (this.noiseBuffer?.sampleRate === context.sampleRate) return this.noiseBuffer;
    const length = Math.floor(context.sampleRate * NOISE_SECONDS);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    return buffer;
  }
}
