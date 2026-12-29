import type { OpenVideo } from './film.types';

/** A media element can only be wired to one audio graph, so every playback opens a new one. */
export async function openVideo(source: string, settings: Partial<HTMLVideoElement> = {}): Promise<OpenVideo> {
  const video = Object.assign(document.createElement('video'), { playsInline: true, preload: 'auto', ...settings, src: source });
  const close = (): void => {
    video.pause();
    video.removeAttribute('src');
    video.load();
  };
  try {
    await firstPicture(video);
  } catch (error) {
    close();
    throw error;
  }
  return { video, close };
}

async function firstPicture(video: HTMLVideoElement): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    video.onloadeddata = () => resolve();
    video.onerror = () => reject(new Error("This browser can't open the video. MP4 and WebM files usually work; many MKV files don't. Jellyfin can convert it while you watch."));
  });
  if (!video.videoWidth) throw new Error('This file has sound but no picture.');
}
