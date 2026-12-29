import type { WebGLRenderTarget } from 'three';
import type { StoredDepth } from '../depth-store.types';

export interface SteadyMap {
  of: StoredDepth | null;
  target: WebGLRenderTarget;
}
