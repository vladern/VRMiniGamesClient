import type { DepthReady } from '../../../domain/ports/depth-estimator.port';
import type { QualityLevel } from '../../../domain/quality/quality.types';

export interface FilmReelSettings {
  level: QualityLevel;
  /** Seconds of film whose depth is worked out before it is seen. 0 does it while it plays. */
  aheadSeconds: number;
  /** The most the film waits for before it starts, when the AI goes slowly while it plays. */
  enoughSeconds: number;
  /** Seconds that have to be ready to start, when the AI is well ahead of the film. */
  startSeconds: number;
  /** Works out the depth of a picture in one refresh and shows it in the next, so that neither has too much to do. */
  isSpread: boolean;
  /** Works out most of the depth while the film is stopped, and the rest slowly while it plays. */
  isGentle: boolean;
}

/** What the measurements need to know of the film. */
export interface ReelFigures {
  ai: DepthReady | null;
  shown: number;
  dropped: number;
  frameSource: string;
  /** Seconds of film with their depth ready, infinite at the end, or null when it is worked out live. */
  margin: number | null;
  waits: number;
  /** Seconds the picture and the sound are held back. */
  delay: number;
  delayChanges: number;
  cuts: number;
  /** What stopped the AI each time it had to start again, for the report. */
  failures: readonly string[];
  /** Seconds of the film at which the AI saw almost no depth, for the report. */
  flatAt: readonly number[];
}
