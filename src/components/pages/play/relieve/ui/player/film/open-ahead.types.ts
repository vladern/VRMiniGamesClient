import type { WebGLRenderer } from 'three';
import type { DepthEstimator } from '../../../domain/ports/depth-estimator.port';
import type { DepthStore } from '../../scene/depth-store';
import type { DepthAhead } from './depth-ahead';
import type { PictureFollower } from './picture-follower';

/** Who works with what is read ahead. */
export interface AheadCrew {
  renderer: WebGLRenderer;
  depth: DepthEstimator;
  depths: DepthStore;
  follower: PictureFollower;
}

export interface OpenAhead {
  ahead: DepthAhead;
  /** Lets go of the file. */
  close: () => void;
}
