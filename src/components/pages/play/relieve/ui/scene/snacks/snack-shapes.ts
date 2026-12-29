import type { BufferGeometry } from 'three';
import { BUCKET, CUP, STRAW_TIP } from '../../../domain/snacks/snack-sizes';
import { THREE } from '../three';
import { joined, painted, striped } from './shape-parts';

const RED = [0.5, 0.012, 0.02] as const;
const CREAM = [0.82, 0.72, 0.55] as const;
const TEAL = [0.006, 0.16, 0.17] as const;
const WHITE = [0.75, 0.75, 0.73] as const;
const BUTTER = [0.62, 0.36, 0.07] as const;
const PUFF = [0.9, 0.8, 0.56] as const;

/** A paper bucket with red and cream stripes. */
export function bucketShape(): BufferGeometry {
  const { bottom, top, height } = BUCKET;
  return joined([
    striped(bottom, top, 0, height, 20, [RED, CREAM]),
    painted(new THREE.TorusGeometry(top, 0.0022, 6, 40).rotateX(Math.PI / 2).translate(0, height, 0), CREAM),
    painted(new THREE.CircleGeometry(bottom, 30).rotateX(-Math.PI / 2).translate(0, 0.003, 0), CREAM),
  ]);
}

/** What fills the gaps between the popcorn on top. One metre wide, to be scaled. */
export function fillingShape(): BufferGeometry {
  return painted(new THREE.CircleGeometry(1, 30).rotateX(-Math.PI / 2), BUTTER);
}

/** One piece of popcorn: a few puffs around a toasted heart. */
export function popcornShape(): BufferGeometry {
  const puff = (radius: number, x: number, y: number, z: number, colour: readonly [number, number, number]): BufferGeometry => {
    const ball = new THREE.IcosahedronGeometry(radius, 1);
    // Round to the light, although it has few faces.
    ball.setAttribute('normal', ball.getAttribute('position').clone());
    return painted(ball.translate(x, y, z), colour);
  };
  return joined([puff(0.0075, 0.005, 0.002, 0.001, PUFF), puff(0.007, -0.005, 0.003, 0.003, PUFF), puff(0.0068, 0, 0.004, -0.006, PUFF), puff(0.005, 0.001, -0.004, 0.002, BUTTER)]);
}

/** A paper cup with its lid and a bent straw. */
export function drinkShape(): BufferGeometry {
  const { bottom, top, height } = CUP;
  const at = (y: number): number => bottom + ((top - bottom) * y) / height;
  const bend = { x: STRAW_TIP.x * 0.25, y: height + 0.045, z: STRAW_TIP.z * 0.25 };
  const straw = (from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, stripes: number): BufferGeometry[] =>
    Array.from({ length: stripes }, (_, i) => {
      const [a, b] = [i / stripes, (i + 1) / stripes].map((t) => new THREE.Vector3().lerpVectors(from as never, to as never, t));
      const piece = new THREE.CylinderGeometry(0.0033, 0.0033, a.distanceTo(b), 8, 1, true).translate(0, a.distanceTo(b) / 2, 0);
      piece.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())).translate(a.x, a.y, a.z);
      return painted(piece, i % 2 ? CREAM : RED);
    });
  return joined([
    striped(bottom, at(0.05), 0, 0.05, 12, [TEAL]),
    striped(at(0.05), at(0.062), 0.05, 0.062, 12, [CREAM]),
    striped(at(0.062), at(0.1), 0.062, 0.1, 12, [RED]),
    striped(at(0.1), at(0.112), 0.1, 0.112, 12, [CREAM]),
    striped(at(0.112), top, 0.112, height, 12, [TEAL]),
    painted(new THREE.CylinderGeometry(top * 0.93, top * 1.06, 0.01, 30).translate(0, height + 0.004, 0), WHITE),
    painted(new THREE.TorusGeometry(top * 1.03, 0.0028, 6, 30).rotateX(Math.PI / 2).translate(0, height, 0), WHITE),
    ...straw({ x: 0, y: height, z: 0 }, bend, 3),
    ...straw(bend, STRAW_TIP, 3),
  ]);
}
