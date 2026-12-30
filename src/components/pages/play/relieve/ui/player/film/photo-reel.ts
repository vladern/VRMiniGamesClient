import { depthInputSize } from '../../../domain/depth-input-size';
import { pictureShape } from '../../../domain/film/picture-shape';
import type { PictureShape } from '../../../domain/film/picture-shape.types';
import type { DepthEstimator } from '../../../domain/ports/depth-estimator.port';
import { DepthStore } from '../../scene/depth-store';
import { frameSize } from '../../scene/frame-size';
import { FrameStore } from '../../scene/frame-store';
import type { PhotoSource } from './film.types';
import { loadingWords } from './loading-words';
import type { FilmPicture, Reel, ReelParts, ReelPhase } from './reel.types';

const PICTURE_SIDE = 2560;

/** Shows a photo. Its depth is worked out once, so the AI can look at it with all the detail it was trained with. */
export class PhotoReel implements Reel {
  readonly shape: PictureShape;
  readonly position = 0;
  readonly duration = 0;
  readonly wantsPlay = false;
  phase: ReelPhase = 'preparing';
  private readonly frames: FrameStore;
  private readonly depths: DepthStore;
  private depth: DepthEstimator | null = null;
  private version = 0;
  private isRefined = false;
  private isDisposed = false;

  constructor(
    private readonly source: PhotoSource,
    private readonly depthSide: number,
    private readonly parts: ReelParts,
  ) {
    const { width, height } = source.picture;
    this.shape = pictureShape(source.layout, width, height);
    this.frames = new FrameStore(...frameSize(width, height, PICTURE_SIDE), 1);
    this.depths = new DepthStore(width, height, 1);
  }

  async prepare(): Promise<void> {
    const { source, parts } = this;
    const frame = new VideoFrame(source.picture, { timestamp: 0 });
    this.frames.add(parts.renderer, frame, 0);
    this.version++;
    if (source.layout !== 'mono' || !parts.newDepth) {
      frame.close();
    } else {
      await this.workOutDepth(frame, parts.newDepth()).catch((error: Error) => {
        if (!this.isDisposed) parts.onDepthLost(error.message);
      });
    }
    this.phase = 'paused';
  }

  play(): Promise<void> {
    return Promise.resolve();
  }

  pause(): void {
    // A photo doesn't move.
  }

  seek(): void {
    // Nor has it anywhere to go.
  }

  update(): FilmPicture | null {
    const [frame] = this.frames.frames;
    const [map] = this.depths.maps;
    if (!frame) return null;
    if (map && !this.isRefined) {
      this.depths.refine(this.parts.renderer, frame.texture, 0, { before: map, after: map, mix: 0 });
      this.isRefined = true;
      this.version++;
    }
    return { image: frame.texture, depthMap: this.isRefined ? this.depths.texture : null, version: this.version };
  }

  dispose(): void {
    this.isDisposed = true;
    this.depth?.dispose();
    this.frames.dispose();
    this.depths.dispose();
  }

  private async workOutDepth(frame: VideoFrame, depth: DepthEstimator): Promise<void> {
    this.depth = depth;
    try {
      const { width, height } = this.source.picture;
      await depth.start({ variant: 'fp16', batch: 16, isAhead: false, ...depthInputSize(width, height, this.depthSide) }, (loaded, total) =>
        this.parts.onProgress(loadingWords(loaded, total)),
      );
      await new Promise<void>((resolve, reject) => {
        depth.onError = (message) => reject(new Error(message));
        depth.onMap = (map) => {
          if (!this.isDisposed) this.depths.add(map, { time: 0, shot: null, mark: null });
          resolve();
        };
        depth.send(1, frame);
      });
    } finally {
      frame.close();
      depth.dispose();
      this.depth = null;
    }
  }
}
