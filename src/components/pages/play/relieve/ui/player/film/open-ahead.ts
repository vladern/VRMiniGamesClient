import { CutFinder } from './cut-finder';
import type { AheadParts, AheadSettings } from './depth-ahead.types';
import { DepthAhead } from './depth-ahead';
import type { VideoSource } from './film.types';
import { FrameWatcher } from './frame-watcher';
import type { AheadCrew, OpenAhead } from './open-ahead.types';

/** Opens the film a second time, silent and unseen, to read it before the viewer gets there. */
export async function openAhead(source: VideoSource, { renderer, depth, depths, follower }: AheadCrew, settings: AheadSettings): Promise<OpenAhead> {
  const { video: lead, close: closeVideo } = await source.open({ muted: true, loop: false });
  const watcher = new FrameWatcher(lead);
  const finder = new CutFinder(renderer, follower);
  const parts: AheadParts = {
    depth, lead, maps: depths.maps, room: depths.capacity,
    take: () => watcher.take(),
    grab: () => new VideoFrame(lead),
    isCut: (frame) => finder.isCut(frame),
    mark: (frame) => depths.mark(renderer, frame),
  };
  const ahead = new DepthAhead(parts, settings);
  const close = (): void => {
    ahead.dispose();
    watcher.dispose();
    finder.dispose();
    closeVideo();
  };
  return { ahead, close };
}
