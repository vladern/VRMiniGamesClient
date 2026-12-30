import type { OpenVideo } from './film.types';
import { openVideo } from './open-video';

/** Seconds of film kept once seen. More would fill the memory of a headset in a long film. */
const KEPT_BEHIND = 20;
const KEPT_AHEAD = 45;
const MOST_REPAIRS = 3;
/** Copied from the package by angular.json. Without it, each piece would be taken apart where the picture is drawn, and stop it. */
const WORKER_PATH = '/hls.worker.js';

/** Opens a film that a server converts while it is watched, and that comes in pieces. */
export async function openStream(url: string, settings: Partial<HTMLVideoElement> = {}): Promise<OpenVideo> {
  const { default: Hls } = await import('hls.js');
  if (!Hls.isSupported()) return openVideo(url, settings);
  const hls = new Hls({ backBufferLength: KEPT_BEHIND, maxBufferLength: KEPT_AHEAD, maxMaxBufferLength: KEPT_AHEAD, workerPath: WORKER_PATH });
  let film: OpenVideo | null = null;
  let repairs = 0;
  const broken = new Promise<never>((_, reject) => {
    // hls.js has already tried several times when it says that an error is fatal.
    hls.on(Hls.Events.ERROR, (_event, { fatal, type }) => {
      if (!fatal) return;
      if (type === Hls.ErrorTypes.MEDIA_ERROR && repairs++ < MOST_REPAIRS) {
        hls.recoverMediaError();
        return;
      }
      film?.onBroken?.();
      reject(new Error("The server couldn't send the film. Its log in Jellyfin tells why."));
    });
  });
  try {
    const opened = await openVideo('', settings, (element) => {
      hls.loadSource(url);
      hls.attachMedia(element);
      return broken;
    });
    film = opened;
    const { close } = opened;
    opened.close = () => {
      hls.destroy();
      close();
    };
    return opened;
  } catch (error) {
    hls.destroy();
    throw error;
  }
}
