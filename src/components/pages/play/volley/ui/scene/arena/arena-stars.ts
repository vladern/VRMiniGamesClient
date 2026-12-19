import { seededRandom } from '../../../../../../../shared/utils/seeded-random';
import type { Disposables } from '../../../../../../shared/aframe/disposables';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';

const COUNT = 420;
const DISTANCE = 140;

/** Stars on the upper sky, all above the horizon. */
export function buildStars(three: Three, owned: Disposables): ThreeObject {
  const random = seededRandom(3);
  const points: number[] = [];
  for (let i = 0; i < COUNT; i++) {
    const theta = random() * Math.PI * 2;
    const phi = Math.acos(0.15 + random() * 0.85);
    points.push(
      Math.sin(phi) * Math.cos(theta) * DISTANCE,
      Math.cos(phi) * DISTANCE,
      Math.sin(phi) * Math.sin(theta) * DISTANCE
    );
  }
  const geometry = owned.track(new three.BufferGeometry());
  geometry.setAttribute('position', new three.BufferAttribute(new Float32Array(points), 3));
  const material = new three.PointsMaterial({ color: 0xcfe8ff, size: 0.6, sizeAttenuation: true });
  return new three.Points(geometry, owned.track(material));
}
