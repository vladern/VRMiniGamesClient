import type { XrInputSource } from '../aframe/aframe.types';

export function isDown(source: XrInputSource, button: number): boolean {
  return Boolean(source.gamepad?.buttons?.[button]?.pressed);
}
