import type { WebGLRenderer } from 'three';
import type { KeptDepth } from '../../../domain/ports/kept-depth.port';
import type { DepthStore } from '../../scene/depth-store';

export interface DepthMemoryParts {
  kept: KeptDepth;
  depths: DepthStore;
  renderer: WebGLRenderer;
  /** Which film it is. */
  film: string;
  /** How far ahead the AI would go. */
  aheadSeconds: number;
}
