import type { Texture, WebGLRenderer } from 'three';
import { BarFollower } from '../../../domain/film/bar-follower';
import type { GreyPicture } from '../../../domain/film/bars.types';
import type { FrameLayout } from '../../../domain/film/frame-layout.types';
import { pictureShape } from '../../../domain/film/picture-shape';
import type { PictureShape } from '../../../domain/film/picture-shape.types';
import { LayoutGuesser } from '../../../domain/film/layout-guesser';
import { seeBars } from '../../../domain/film/see-bars';
import { NO_BARS } from '../../../domain/film/no-bars';
import type { PictureSize } from '../../../domain/film/true-size.types';
import { PictureLook } from '../../scene/picture-look';
import type { VideoSource } from './film.types';
import { sizeOfVideo } from './size-of-video';

/** Seconds of film between looks. */
const LOOK_EVERY = 1;

/** Looks at the film now and then to know where its picture is: without its black bars, and one or two views. */
export class PictureFollower {
  shape: PictureShape;
  private readonly sight = new PictureLook();
  private readonly size: PictureSize;
  private across: BarFollower;
  private down: BarFollower;
  private guesser: LayoutGuesser | null;
  private lookedAt = -Infinity;
  /** Before it, what is read ahead tells where the bars are; after it, only what is on show. */
  private hasPlayed = false;
  private isDisposed = false;

  constructor(
    private readonly renderer: WebGLRenderer,
    video: HTMLVideoElement,
    { layout, bars = NO_BARS, isUnseen }: VideoSource,
    /** The file holds both views, and nobody had said so. */
    private readonly onLayout: (layout: FrameLayout) => void,
  ) {
    this.across = new BarFollower(bars.across);
    this.down = new BarFollower(bars.down);
    this.size = sizeOfVideo(video);
    this.shape = pictureShape(layout, this.size.width, this.size.height, bars);
    this.guesser = isUnseen && layout === 'mono' ? new LayoutGuesser() : null;
  }

  /** A picture that will be seen later. */
  readAhead(picture: Texture, time: number): void {
    if (this.guesser || !this.hasPlayed) this.look(picture, time, false);
  }

  /** The one on show, while the film plays. */
  show(picture: Texture, time: number): void {
    this.hasPlayed = true;
    this.look(picture, time, true);
  }

  dispose(): void {
    this.isDisposed = true;
    this.sight.dispose();
  }

  private look(picture: Texture, time: number, isShown: boolean): void {
    if (this.sight.isBusy || Math.abs(time - this.lookedAt) < LOOK_EVERY) return;
    this.lookedAt = time;
    void this.sight.take(this.renderer, picture).then((copy) => this.judge(copy, isShown), () => undefined);
  }

  private judge(picture: GreyPicture, isShown: boolean): void {
    if (this.isDisposed) return;
    const seen = seeBars(picture, this.shape.layout);
    if (isShown || !this.hasPlayed) {
      this.across.look(seen.across);
      this.down.look(seen.down);
      this.reshape(this.shape.layout);
    }
    const layout = this.guesser?.look(picture, { across: seen.across?.size ?? 0, down: seen.down?.size ?? 0 });
    if (!layout) return;
    this.guesser = null;
    if (layout === 'mono') return;
    // Those of the frame aren't those of each view.
    const { across, down } = seeBars(picture, layout);
    this.across = new BarFollower(across?.isSharp ? across.size : 0);
    this.down = new BarFollower(down?.isSharp ? down.size : 0);
    this.reshape(layout);
    this.onLayout(layout);
  }

  private reshape(layout: FrameLayout): void {
    this.shape = pictureShape(layout, this.size.width, this.size.height, { across: this.across.size, down: this.down.size });
  }
}
