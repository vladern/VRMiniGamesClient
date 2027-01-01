import { trueSize } from '../../../domain/film/true-size';
import type { PictureSize } from '../../../domain/film/true-size.types';

/** The size that gives the proportions of a video with a picture ready, whatever its label says. */
export function sizeOfVideo(video: HTMLVideoElement): PictureSize {
  const labelled = { width: video.videoWidth, height: video.videoHeight };
  try {
    const frame = new VideoFrame(video, { timestamp: 0 });
    const { visibleRect } = frame;
    frame.close();
    return visibleRect ? trueSize(visibleRect, labelled) : labelled;
  } catch {
    return labelled;
  }
}
