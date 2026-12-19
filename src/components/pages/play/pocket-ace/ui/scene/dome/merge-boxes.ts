import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import type { ColorBox } from './merge-boxes.types';

/** Joins boxes of several colors into a single geometry. */
export function mergeBoxes(T: Three, boxes: readonly ColorBox[]): ThreeObject {
  const positions: number[] = [];
  const colors: number[] = [];
  const color = new T.Color();
  for (const { size, at, color: name, tilt = 0 } of boxes) {
    const box = new T.BoxGeometry(...size).toNonIndexed();
    box.rotateX(tilt);
    box.translate(...at);
    const { position, normal } = box.attributes;
    color.set(name);
    for (let i = 0; i < position.count; i++) {
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      // Faces that look up or forward catch more light.
      const light = 0.55 + 0.25 * Math.max(0, normal.getY(i)) + 0.45 * Math.max(0, normal.getZ(i));
      colors.push(color.r * light, color.g * light, color.b * light);
    }
    box.dispose();
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return geometry;
}
