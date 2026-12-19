/** One synthesized note. Frequencies in Hz and times in seconds. */
export interface Note {
  startFreq: number;
  endFreq: number;
  duration: number;
  delay?: number;
  type: OscillatorType;
  gain: number;
  pan: number;
  /** Softens everything above this frequency. */
  filterCutoff?: number;
}
