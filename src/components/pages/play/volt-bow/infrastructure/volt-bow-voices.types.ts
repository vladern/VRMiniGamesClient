/** One layer of a sound: a tone that glides from one frequency to another, or filtered noise. */
export interface Voice {
  wave: OscillatorType | 'noise';
  /** Tone: frequency at the start and at the end. Noise: the same for its filter. */
  from: number;
  to: number;
  lengthS: number;
  gain: number;
  delayS?: number;
  attackS?: number;
  filter?: BiquadFilterType;
}

/** The part of the shared audio output that this game uses. */
export interface AudioDesk {
  wake(): AudioContext | null;
  noise(context: AudioContext): AudioBuffer;
}
