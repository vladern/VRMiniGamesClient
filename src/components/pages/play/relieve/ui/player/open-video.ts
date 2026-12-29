/** A media element can only be wired to one audio graph, so every playback opens a new one. */
export async function openVideo(source: string, settings: Partial<HTMLVideoElement> = {}): Promise<HTMLVideoElement> {
  const video = Object.assign(document.createElement('video'), { src: source, loop: true, playsInline: true, preload: 'auto', ...settings });
  await new Promise<void>((resolve, reject) => {
    video.onloadeddata = () => resolve();
    video.onerror = () => reject(new Error("This browser can't open the video. Try an MP4 (H.264 and AAC) or a WebM."));
  });
  if (!video.videoWidth) throw new Error('This file has no picture that can be read.');
  return video;
}
