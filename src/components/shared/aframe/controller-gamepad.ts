import type { AframeEntity, XrGamepad } from './aframe.types';

/** Gamepad of a controller entity, as seen by the given A-Frame component. */
export function controllerGamepad(
  entity: AframeEntity,
  component: 'tracked-controls' | 'meta-touch-controls'
): XrGamepad | undefined {
  const controls = entity.components?.[component] as { controller?: { gamepad?: XrGamepad } } | undefined;
  return controls?.controller?.gamepad;
}
