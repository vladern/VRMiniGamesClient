import type { ShotStart } from '../../../domain/film/shot.types';
import type { DepthEstimator } from '../../../domain/ports/depth-estimator.port';
import type { Preparation } from '../../../domain/watched/preparation.types';
import type { DepthJobInfo } from './depth-feeder.types';

/** The part of a video element that reading ahead needs. */
export type LeadVideo = Pick<HTMLVideoElement, 'currentTime' | 'duration' | 'playbackRate' | 'paused' | 'ended' | 'play' | 'pause'>;

export interface AheadParts {
  depth: DepthEstimator;
  /** The same film in a player of its own, which nobody sees. */
  lead: LeadVideo;
  /** Media time of a new frame of `lead`, or null. */
  take: () => number | null;
  /** That frame, or null if it is gone: a film that comes from a server may jump or run out at that very moment. */
  grab: () => VideoFrame | null;
  /** Tells if a frame is the first of a new shot, compared with the one before. */
  isCut: (frame: VideoFrame) => Promise<boolean>;
  /** Remembers what the frame looks like and gives back where. */
  mark: (frame: VideoFrame) => number;
  /** The maps already made, in order. */
  maps: readonly { time: number }[];
  /** How many of them can be kept. */
  room: number;
}

export interface AheadSettings {
  /** How far it goes on while the film is stopped. */
  seconds: number;
  /** What a film waits for before it starts. */
  enoughSeconds: number;
  /** Enough to start with when the AI is well ahead of the film's pace: the rest is made while it plays. */
  startSeconds: number;
  mapsPerSecond: number;
  /** On a headset: while the film plays the AI goes as slow as the picture needs, so more has to be ready before. */
  isGentle: boolean;
  /** How fast that is on this device. */
  playSpeed: { read(): number; keep(speed: number): void };
}

export interface AheadJob extends DepthJobInfo {
  mark: number;
  /** Where the shot of this frame starts, if it is the first map of it. */
  shot: ShotStart | null;
}

/** Where the depth of what comes next is taken from. */
export interface DepthReading {
  /** Times the film ran out of depth and had to stop. */
  readonly waits: number;
  /** Seconds of film with their depth ready after `playhead`. Infinite if there is nothing else to wait for. */
  margin(playhead: number): number;
  isReady(playhead: number): boolean;
  wait(playhead: number): void;
  hurry(): void;
  preparation(playhead: number, duration: number): Preparation | null;
  /** `refreshAt` is the time of the refresh as the screen tells it. */
  update(playhead: number, isPlaying: boolean, now: number, refreshAt?: number): void;
  rest(): void;
  /** False if the maps there are still of use. */
  jump(time: number): boolean;
  setRate(mapsPerSecond: number): void;
}

/** A frame picked for the AI. */
export interface AheadFrame {
  frame: VideoFrame;
  time: number;
}
