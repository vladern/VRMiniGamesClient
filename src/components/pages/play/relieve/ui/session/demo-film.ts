import type { VideoSource } from '../player/film/film.types';
import { openVideo } from '../player/film/open-video';

const ADDRESS = '/relieve-demo/nekovolt-trailer-sbs.mp4';

/** The trailer of all the games, already in 3D, so the headset only has to play it. It starts over when it ends. */
export const DEMO_FILM: VideoSource = {
  kind: 'video',
  id: 'demo:trailer',
  title: 'Nekovolt trailer',
  layout: 'side-by-side',
  shared: 'demo',
  start: 0,
  open: (settings) => openVideo(ADDRESS, { loop: true, ...settings }),
};
