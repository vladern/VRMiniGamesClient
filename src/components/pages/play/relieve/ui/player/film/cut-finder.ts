import type { WebGLRenderer } from 'three';
import { CutWatcher } from '../../../domain/cut-watcher';
import { FrameGlance } from '../../scene/frame-glance';
import type { PictureFollower } from './picture-follower';

/** Tells which of the frames read ahead begin a shot, and lets the follower see them too. */
export class CutFinder {
  private readonly glance = new FrameGlance();
  private readonly cuts = new CutWatcher();

  constructor(
    private readonly renderer: WebGLRenderer,
    private readonly follower: PictureFollower,
  ) {}

  async isCut(frame: VideoFrame): Promise<boolean> {
    const taking = this.glance.take(this.renderer, frame);
    // The frame is on the graphics chip already, so looking at it again costs little.
    this.follower.readAhead(this.glance.picture, frame.timestamp / 1e6);
    return this.cuts.look(await taking);
  }

  dispose(): void {
    this.glance.dispose();
  }
}
