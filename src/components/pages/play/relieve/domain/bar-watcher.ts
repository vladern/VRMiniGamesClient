import { WHOLE_FRAME, pictureArea } from './picture-area';
import type { PictureArea } from './picture-area.types';

/** Pictures in a row that have to agree before a part of the frame is taken for a bar: a dark moment isn't one. */
const AGREE = 8;
/** The edge of a bar is blurred, so it seems to move by this share of the frame from picture to picture. */
const ROOM = 0.03;

const isSame = (a: PictureArea, b: PictureArea): boolean => Math.abs(a.left - b.left) <= ROOM && Math.abs(a.top - b.top) <= ROOM;

/** Follows the black bars through the film. The first picture that can be told and those with more to see count at once. */
export class BarWatcher {
  private area: PictureArea | null = null;
  private candidate = WHOLE_FRAME;
  private times = 0;

  look(picture: Float32Array, width: number, height: number): PictureArea {
    const seen = pictureArea(picture, width, height);
    if (!seen) return this.area ?? WHOLE_FRAME;
    this.times = isSame(seen, this.candidate) ? this.times + 1 : 1;
    this.candidate = seen;
    const { area } = this;
    if (!area || this.times >= AGREE) return (this.area = area && isSame(area, seen) ? area : seen);
    const showsMore = seen.left < area.left - ROOM || seen.top < area.top - ROOM;
    if (showsMore) this.area = seen;
    return this.area!;
  }
}
