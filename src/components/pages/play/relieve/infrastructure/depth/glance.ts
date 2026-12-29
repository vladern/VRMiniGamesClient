import { BarWatcher } from '../../domain/bar-watcher';
import { WHOLE_FRAME } from '../../domain/picture-area';
import type { PictureArea } from '../../domain/picture-area.types';
import { PictureChange } from '../../domain/picture-change';
import { BufferReader } from './buffer-reader';
import type { Glimpse } from './depth-worker.types';
import { FramePreprocessor } from './frame-preprocessor';

const WIDTH = 128;
const HEIGHT = 72;

/** Looks at a tiny copy of each frame before the model does, to find its black bars and tell a new shot. */
export class Glance {
  private readonly preprocessor: FramePreprocessor;
  private readonly reader: BufferReader;
  private readonly bars = new BarWatcher();
  private readonly pictures = new PictureChange();
  private area: PictureArea = WHOLE_FRAME;

  constructor(device: GPUDevice) {
    this.preprocessor = new FramePreprocessor(device, WIDTH, HEIGHT, false);
    this.reader = new BufferReader(device, this.preprocessor.buffer, WIDTH * HEIGHT * 3, 'float32');
  }

  async take(frame: VideoFrame): Promise<Glimpse> {
    this.preprocessor.run(frame, WHOLE_FRAME);
    const picture = await this.reader.read();
    const area = this.bars.look(picture, WIDTH, HEIGHT);
    // The bars never change, so they would hide part of a new shot.
    const change = this.pictures.measure(picture, WIDTH, HEIGHT) / (area.width * area.height);
    // A map of another part of the frame can't be blended with the one before.
    const isOtherArea = area !== this.area;
    this.area = area;
    return { area, change: isOtherArea ? Infinity : change };
  }
}
