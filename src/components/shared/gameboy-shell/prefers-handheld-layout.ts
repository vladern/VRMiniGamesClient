import { HANDHELD_QUERY } from './handheld.constants';

/** True when the viewport uses the handheld (GameBoy) layout. */
export function prefersHandheldLayout(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(HANDHELD_QUERY).matches;
}
