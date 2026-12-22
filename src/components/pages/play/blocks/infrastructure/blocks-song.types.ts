export type SongLayer = 'base' | 'drums' | 'arp' | 'lead';

export interface SongNote {
  /** Sixteenth inside the bar, from 0 to 15. */
  step: number;
  /** MIDI number: 69 is the A of 440 Hz. */
  pitch: number;
  /** Length in sixteenths. */
  steps: number;
}

export interface SongBar {
  bass: number;
  /** From low to high. */
  chord: readonly number[];
  lead: readonly SongNote[];
}

export interface Tone {
  type: OscillatorType;
  pitch: number;
  at: number;
  lengthS: number;
  attackS: number;
  gain: number;
  cutoffHz: number;
  /** Cents between its two voices; none plays a single voice. */
  detune?: number;
}

export interface Hit {
  at: number;
  lengthS: number;
  gain: number;
  filter: BiquadFilterType;
  hz: number;
}
