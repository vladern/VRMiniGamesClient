/** While it jumps or waits for the server, a video has a time but no picture of it. */
export const hasPicture = ({ seeking, readyState }: HTMLVideoElement): boolean => !seeking && readyState >= HTMLMediaElement.HAVE_CURRENT_DATA;

/** The picture on a video, or null if it has none: it may lose it between being asked and being read. */
export function grabFrame(video: HTMLVideoElement, options?: VideoFrameInit): VideoFrame | null {
  try {
    return new VideoFrame(video, options);
  } catch {
    return null;
  }
}
