import type { OpenVideo } from './film.types';
import { openVideo } from './open-video';

/** Seconds of film kept once seen. More would fill the memory of a headset in a long film. */
const KEPT_BEHIND = 20;
const KEPT_AHEAD = 45;

/** Opens a film that a server converts while it is watched, and that comes in pieces. */
export async function openStream(url: string, settings: Partial<HTMLVideoElement> = {}): Promise<OpenVideo> {
  const { default: Hls } = await import('hls.js');
  if (!Hls.isSupported()) return openVideo(url, settings);
  const hls = new Hls({ backBufferLength: KEPT_BEHIND, maxBufferLength: KEPT_AHEAD, maxMaxBufferLength: KEPT_AHEAD });
  try {
    const { video, close } = await openVideo('', settings, (element) => {
      hls.loadSource(url);
      hls.attachMedia(element);
      return new Promise((_, reject) => {
        hls.on(Hls.Events.ERROR, (_event, { fatal, type }) => {
          if (!fatal) return;
          // Servers take a moment to start converting, and networks fail: it is worth another try.
          if (type === Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
          else reject(new Error("The server couldn't send the film. Its log in Jellyfin tells why."));
        });
      });
    });
    return {
      video,
      close: () => {
        hls.destroy();
        close();
      },
    };
  } catch (error) {
    hls.destroy();
    throw error;
  }
}
