import { CutFinder } from './cut-finder';
import type { AheadParts } from './depth-ahead.types';
import { DepthAhead } from './depth-ahead';
import type { FilmReelSettings } from './film-reel.types';
import type { VideoSource } from './film.types';
import { grabFrame, hasPicture } from './grab-frame';
import { FrameWatcher } from './frame-watcher';
import type { AheadCrew, OpenAhead } from './open-ahead.types';
import { playSpeed } from './play-speed';

/** Opens the film a second time, silent and unseen, to read it before the viewer gets there, from where the depth kept of it ends. */
export async function openAhead(source: VideoSource, { renderer, depth, depths, follower, memory, position }: AheadCrew, { aheadSeconds, enoughSeconds, startSeconds, isGentle, level }: FilmReelSettings): Promise<OpenAhead> {
  const until = await memory.bringBack(position());
  const { clears } = depths;
  const settings = { muted: true, loop: false };
  const { video: lead, close: closeVideo } = await (source.openApart?.(settings) ?? source.open(settings));
  const watcher = new FrameWatcher(lead);
  const finder = new CutFinder(renderer, follower);
  const parts: AheadParts = {
    depth, lead, maps: depths.maps, room: depths.capacity,
    take: () => (hasPicture(lead) ? watcher.take() : null),
    grab: () => grabFrame(lead),
    isCut: (frame) => finder.isCut(frame),
    mark: (frame) => depths.mark(renderer, frame),
  };
  const ahead = new DepthAhead(parts, { seconds: aheadSeconds, enoughSeconds, startSeconds, isGentle, playSpeed, mapsPerSecond: level.mapsPerSecond });
  if (position() > 0) ahead.jump(position());
  // Unless the film jumped meanwhile, and threw them away.
  if (until !== null && clears === depths.clears) ahead.resume(until);
  const close = (): void => {
    ahead.dispose();
    watcher.dispose();
    finder.dispose();
    closeVideo();
  };
  return { ahead, close };
}
