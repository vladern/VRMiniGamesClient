import type { FrameLayout } from '../../../domain/film/frame-layout.types';

export interface VideoFacts {
  layout: FrameLayout;
  /** A soundtrack this browser will leave silent. */
  silentAudio: string | null;
}
