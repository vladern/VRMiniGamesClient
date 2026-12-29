import type { AheadParts, AheadSettings } from './depth-ahead.types';
import { DepthAhead } from './depth-ahead';
import { FrameWatcher } from './frame-watcher';
import type { OpenAhead } from './open-ahead.types';
import { openVideo } from './open-video';

/** Opens the film a second time, silent and unseen, to read it before the viewer gets there. */
export async function openAhead(source: string, parts: Pick<AheadParts, 'depth' | 'mark' | 'maps'>, settings: AheadSettings): Promise<OpenAhead> {
  const lead = await openVideo(source, { muted: true, loop: false });
  const watcher = new FrameWatcher(lead);
  const ahead = new DepthAhead({ ...parts, lead, take: () => watcher.take(), grab: () => new VideoFrame(lead) }, settings);
  const close = (): void => {
    watcher.dispose();
    lead.pause();
    lead.removeAttribute('src');
    lead.load();
  };
  return { ahead, close };
}
