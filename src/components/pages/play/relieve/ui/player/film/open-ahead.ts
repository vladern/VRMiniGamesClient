import type { AheadParts, AheadSettings } from './depth-ahead.types';
import { DepthAhead } from './depth-ahead';
import type { VideoSource } from './film.types';
import { FrameWatcher } from './frame-watcher';
import type { OpenAhead } from './open-ahead.types';

/** Opens the film a second time, silent and unseen, to read it before the viewer gets there. */
export async function openAhead(source: VideoSource, parts: Pick<AheadParts, 'depth' | 'isCut' | 'mark' | 'maps' | 'room'>, settings: AheadSettings): Promise<OpenAhead> {
  const { video: lead, close: closeVideo } = await source.open({ muted: true, loop: false });
  const watcher = new FrameWatcher(lead);
  const ahead = new DepthAhead({ ...parts, lead, take: () => watcher.take(), grab: () => new VideoFrame(lead) }, settings);
  const close = (): void => {
    ahead.dispose();
    watcher.dispose();
    closeVideo();
  };
  return { ahead, close };
}
