import type { VideoSource } from '../player/film/film.types';
import { openVideo } from '../player/film/open-video';

const ADDRESS = '/relieve-demo/robots-sbs.mp4';

/** A short film that comes with Relieve, already in 3D, so the headset only has to play it. It starts over when it ends. */
export const DEMO_FILM: VideoSource = {
  kind: 'video',
  id: 'demo:robots',
  title: 'Relieve demo',
  layout: 'side-by-side',
  shared: 'demo',
  start: 0,
  open: (settings) => openVideo(ADDRESS, { loop: true, ...settings }),
};
