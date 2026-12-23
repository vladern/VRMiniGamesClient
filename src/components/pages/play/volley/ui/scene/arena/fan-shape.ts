import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import type { FanPart } from './arena.types';

const SHIRT = 1;
const PANTS = 0.32;
const SKIN = 0.8;
const HAIR = 0.16;

const BODY: readonly FanPart[] = [
  { size: [0.075, 0.06, 0.4], at: [-0.075, 0.2, 0], shade: PANTS },
  { size: [0.075, 0.06, 0.4], at: [0.075, 0.2, 0], shade: PANTS },
  { size: [0.165, 0.125, 0.36], at: [0, 0.56, 0], shade: SHIRT, flat: 0.62 },
  { size: [0.055, 0.05, 0.08], at: [0, 0.77, 0], shade: SKIN },
  { size: [0.095, 0.105, 0.19], at: [0, 0.88, 0.005], shade: SKIN, round: true },
  { size: [0.11, 0.115, 0.17], at: [0, 0.92, -0.025], shade: HAIR, round: true },
];
const ARMS_DOWN: readonly FanPart[] = [-1, 1].map((s) => ({ size: [0.045, 0.035, 0.4], at: [s * 0.2, 0.52, 0.03], shade: SHIRT * 0.8, roll: s * 0.16 }));
const ARMS_UP: readonly FanPart[] = [-1, 1].flatMap((s) => [
  { size: [0.05, 0.04, 0.27], at: [s * 0.23, 0.78, 0.02], shade: SHIRT * 0.8, roll: -s * 0.6 },
  { size: [0.036, 0.03, 0.24], at: [s * 0.29, 1.0, 0.04], shade: SKIN, roll: s * 0.12 },
]);

/** One spectator in a single shape, facing +z, about a meter tall. The shades are kept in the vertices, over the color of each copy. */
export function fanShape(T: Three, areArmsUp: boolean): ThreeObject {
  const points: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  for (const { size, at, shade, roll = 0, flat = 1, round = false } of [...BODY, ...(areArmsUp ? ARMS_UP : ARMS_DOWN)]) {
    const [top, bottom, height] = size;
    const shape = (round ? new T.SphereGeometry(top, 6, 4) : new T.CylinderGeometry(top, bottom, height, 5, 1, true)).toNonIndexed();
    shape.scale(1, 1, flat);
    shape.rotateZ(roll);
    shape.translate(...at);
    points.push(...shape.attributes.position.array);
    normals.push(...shape.attributes.normal.array);
    for (let i = 0; i < shape.attributes.position.count; i++) colors.push(shade, shade, shade);
    shape.dispose();
  }
  const fan = new T.BufferGeometry();
  fan.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  fan.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  fan.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return fan;
}
