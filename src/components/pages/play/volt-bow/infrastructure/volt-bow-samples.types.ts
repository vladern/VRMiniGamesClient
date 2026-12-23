export interface SampleSpec {
  /** Recordings of it: `<name>-0.ogg` and on; a single one is just `<name>.ogg`. */
  takes: number;
  gain: number;
  /** Seconds that have to go by before it sounds again. */
  gapS: number;
  /** How much its pitch changes from one time to the next. */
  detune: number;
  /** Placed with the shape of the ears: costs more, for the few sounds that have to be found by ear. */
  isExact?: boolean;
}
