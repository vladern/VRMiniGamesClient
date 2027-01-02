import type { Bars } from '../../../domain/film/bars.types';
import type { FrameLayout } from '../../../domain/film/frame-layout.types';

/** A video element with a film in it, and how to let go of it. */
export interface OpenVideo {
  video: HTMLVideoElement;
  close(): void;
  /** Set by whoever plays it, to know that it can't go on. */
  onBroken?: () => void;
}

export interface VideoSource {
  kind: 'video';
  id: string;
  title: string;
  layout: FrameLayout;
  /** Nobody has said for sure what it holds, so it may turn out to be 3D already. */
  isUnseen?: boolean;
  /** Its black bars, if they are known before it starts. */
  bars?: Bars;
  /** What others need to watch it too: the file, or nothing else if it comes with Volt Cinema. Without it, it can't be shared. */
  shared?: Blob | 'demo';
  /** Seconds. */
  start: number;
  /** Tells whoever lent the film how far it is. */
  report?(moment: 'playing' | 'progress' | 'stopped', position: number, isPaused: boolean): void;
  /** Opens it in a new player. */
  open(settings?: Partial<HTMLVideoElement>): Promise<OpenVideo>;
  /** Opens it to be read elsewhere while the other one is watched, when that isn't the same as opening it twice. */
  openApart?(settings?: Partial<HTMLVideoElement>): Promise<OpenVideo>;
}

export interface PhotoSource {
  kind: 'photo';
  id: string;
  title: string;
  layout: FrameLayout;
  picture: ImageBitmap;
}

export type FilmSource = VideoSource | PhotoSource;
