import type { Voice } from '../../../domain/company/company.types';

export interface HeardVoice {
  voice: Voice;
  element: HTMLAudioElement;
  source: MediaStreamAudioSourceNode;
  speaker: PannerNode;
  meter: AnalyserNode;
}
