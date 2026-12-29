import type { FrameLayout } from '../../../domain/film/frame-layout.types';

/** A video element with a film in it, and how to let go of it. */
export interface OpenVideo {
  video: HTMLVideoElement;
  close(): void;
}

export interface VideoSource {
  kind: 'video';
  id: string;
  title: string;
  layout: FrameLayout;
  /** Seconds. */
  start: number;
  /** Opens it in a new player. Reading ahead needs a second one. */
  open(settings?: Partial<HTMLVideoElement>): Promise<OpenVideo>;
}

export interface PhotoSource {
  kind: 'photo';
  id: string;
  title: string;
  layout: FrameLayout;
  picture: ImageBitmap;
}

export type FilmSource = VideoSource | PhotoSource;
