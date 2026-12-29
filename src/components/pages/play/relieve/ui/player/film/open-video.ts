import type { OpenVideo } from './film.types';

/**
 * A media element can only be wired to one audio graph, so every playback opens a new one.
 * `feed` is for films that don't come from an address: it gives them to the element, and only ends if it can't.
 */
export async function openVideo(source: string, settings: Partial<HTMLVideoElement> = {}, feed?: (video: HTMLVideoElement) => Promise<never>): Promise<OpenVideo> {
  // Without `crossOrigin`, the pictures of a server could be seen but not read, and there would be no 3D.
  const video = Object.assign(document.createElement('video'), { playsInline: true, preload: 'auto', crossOrigin: 'anonymous', ...settings, ...(source && { src: source }) });
  const close = (): void => {
    video.onerror = null;
    video.pause();
    video.removeAttribute('src');
    video.load();
  };
  try {
    await Promise.race([firstPicture(video), ...(feed ? [feed(video)] : [])]);
  } catch (error) {
    close();
    throw error;
  }
  const film: OpenVideo = { video, close };
  video.onerror = () => film.onBroken?.();
  return film;
}

async function firstPicture(video: HTMLVideoElement): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    video.onloadeddata = () => resolve();
    video.onerror = () => reject(new Error("This browser can't open the video. MP4 and WebM files usually work; many MKV files don't. Jellyfin can convert it while you watch."));
  });
  if (!video.videoWidth) throw new Error('This file has sound but no picture.');
}
