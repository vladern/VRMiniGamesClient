import type { ShotStart } from '../../../domain/film/shot.types';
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
  /** Tells if a frame is the first of a new shot, compared with the one before. */
  isCut: (frame: VideoFrame) => Promise<boolean>;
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
  /** The AI only works while the film is stopped. On a headset it can't do so without the picture jerking. */
  isStill: boolean;
}

export interface AheadJob extends DepthJobInfo {
  mark: number;
  /** Where the shot of this frame starts, if it is the first map of it. */
  shot: ShotStart | null;
}

/** A frame picked for the AI. */
export interface AheadFrame {
  frame: VideoFrame;
  time: number;
}
