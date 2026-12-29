import type { Texture, WebGLRenderer } from 'three';
import type { Around } from '../../../domain/around.types';
import type { DepthStore } from '../../scene/depth-store';
import type { StoredDepth } from '../../scene/depth-store.types';
import type { StoredFrame } from '../../scene/frame-store.types';
import type { FilmPicture } from './reel.types';

/** Makes the picture on show out of a frame and its depth, and only when one of them changes. */
export class PicturePicker {
  last: FilmPicture | null = null;
  /** Ready for the next refresh. */
  private next: FilmPicture | null = null;
  private version = 0;
  private shown = { frame: -1, map: -1, image: null as Texture | null };

  constructor(
    private readonly depths: DepthStore,
    private readonly renderer: WebGLRenderer,
    /** Works out the depth of a picture in one refresh and shows it in the next. */
    private readonly isSpread: boolean,
  ) {}

  /** The pictures there were can't be shown any more. */
  forget(): void {
    this.last = null;
    this.next = null;
  }

  /** The same frame has to be drawn again. */
  renew(): void {
    this.version++;
  }

  /** `next` comes before anything else on this refresh. True if there was one. */
  turn(): boolean {
    const isShowing = this.next !== null;
    if (this.next) this.last = this.next;
    this.next = null;
    return isShowing;
  }

  pick(frame: StoredFrame, depth: Around<StoredDepth> | null, isShowing: boolean): FilmPicture | null {
    const { shown, depths, renderer } = this;
    const map = depth?.after.time ?? -1;
    if (frame.time !== shown.frame || map !== shown.map || frame.texture !== shown.image) {
      if (depth) depths.refine(renderer, frame.texture, frame.time, depth);
      this.shown = { frame: frame.time, map, image: frame.texture };
      this.version++;
      const picture = { image: frame.texture, depthMap: depth ? depths.texture : null, version: this.version };
      if (this.isSpread && this.last) this.next = picture;
      else this.last = picture;
    } else if (depth && !isShowing) {
      depths.prepare(renderer, depth.after);
    }
    return this.last;
  }
}
