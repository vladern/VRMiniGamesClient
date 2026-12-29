import type { DepthEstimator } from '../../../domain/ports/depth-estimator.port';
import type { DepthJobInfo } from './depth-feeder.types';

/** The part of a video element that reading ahead needs. */
export type LeadVideo = Pick<HTMLVideoElement, 'currentTime' | 'playbackRate' | 'paused' | 'ended' | 'play' | 'pause'>;

export interface AheadParts {
  depth: DepthEstimator;
  /** The same film in a player of its own, which nobody sees. */
  lead: LeadVideo;
  /** Media time of a new frame of `lead`, or null. */
  take: () => number | null;
  grab: () => VideoFrame;
  /** Remembers what the frame looks like and gives back where. */
  mark: (frame: VideoFrame) => number;
  /** The maps already made, in order. */
  maps: readonly { time: number }[];
}

export interface AheadSettings {
  seconds: number;
  /** Enough to start with when the AI is well ahead of the film's pace: the rest is made while it plays. */
  startSeconds: number;
  mapsPerSecond: number;
}

export interface AheadJob extends DepthJobInfo {
  mark: number;
}
