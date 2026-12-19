import type { Three, ThreeObject } from '../../../../../shared/aframe/three.types';

/** A cone one unit long from its base at the origin, bright there and black (so invisible) at the tip. */
export function flameGeometry(T: Three): ThreeObject {
  const geometry = new T.ConeGeometry(1, 1, 8, 3, true);
  geometry.translate(0, 0.5, 0);
  const { position } = geometry.attributes;
  const colors: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const glow = (1 - position.getY(i)) ** 1.5;
    colors.push(glow, glow, glow);
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return geometry;
}
