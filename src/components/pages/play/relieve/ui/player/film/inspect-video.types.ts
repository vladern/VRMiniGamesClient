import type { Bars } from '../../../domain/film/bars.types';
import type { FrameLayout } from '../../../domain/film/frame-layout.types';

export interface VideoFacts {
  layout: FrameLayout;
  bars: Bars;
  /** A soundtrack this browser will leave silent. */
  silentAudio: string | null;
}
