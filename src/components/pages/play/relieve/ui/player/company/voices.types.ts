import type { Voice } from '../../../domain/company/company.types';

/** A voice and how loud it is. */
export interface MeteredVoice {
  voice: Voice;
  source: MediaStreamAudioSourceNode;
  meter: AnalyserNode;
}

export interface HeardVoice extends MeteredVoice {
  element: HTMLAudioElement;
  speaker: PannerNode;
}
