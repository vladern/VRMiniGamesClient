import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';

const LENGTH = 0.3;
const RADIUS = 0.045;

/** Flame that points down from the origin: yellow at the nozzle, orange, then nothing. One draw call for its two layers. */
export function flameMesh(T: Three): ThreeObject {
  const outer = layer(T, RADIUS, LENGTH, [1, 0.34, 0.04], 0.85);
  const inner = layer(T, RADIUS * 0.55, LENGTH * 0.55, [0.8, 0.55, 0.3], 0.8);
  const geometry = new T.BufferGeometry();
  for (const name of ['position', 'color']) {
    const values = [...outer.attributes[name].array, ...inner.attributes[name].array];
    geometry.setAttribute(name, new T.Float32BufferAttribute(values, 3));
  }
  outer.dispose();
  inner.dispose();
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
  });
  return new T.Mesh(geometry, material);
}

function layer(T: Three, radius: number, length: number, [r, g, b]: number[], power: number): ThreeObject {
  const cone = new T.LatheGeometry(
    [
      [0.75, 0],
      [1, 0.16],
      [0.72, 0.45],
      [0.3, 0.8],
      [0.01, 1],
    ].map(([x, y]) => new T.Vector2(x * radius, -y * length)),
    8
  );
  const { position } = cone.attributes;
  const colors: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const fade = power * (1 + position.getY(i) / length) ** 1.4;
    colors.push(r * fade, g * fade, b * fade);
  }
  cone.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const flat = cone.toNonIndexed();
  cone.dispose();
  return flat;
}
