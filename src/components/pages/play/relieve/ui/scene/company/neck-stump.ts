import type { BufferGeometry, Vector3 } from 'three';
import { THREE } from '../three';

/** Metres. It fills a collar, and goes up a little in the middle. */
const SIZE = { across: 0.085, up: 0.03, deep: 0.085 };

/** Closes the collar of a body without a head, with the colour that the neck of `head` has in front. `neck` is where they join. */
export function neckStump(head: BufferGeometry, neck: Vector3): BufferGeometry {
  const { position, uv } = head.attributes;
  const front = neck.clone().setZ(neck.z - SIZE.deep);
  const point = new THREE.Vector3();
  let [nearest, least] = [0, Infinity];
  for (let i = 0; i < position.count; i++) {
    const far = point.fromBufferAttribute(position, i).distanceToSquared(front);
    // Past the picture there is the inside of the mouth.
    if (far < least && uv.getX(i) <= 1) [nearest, least] = [i, far];
  }
  const stump = new THREE.SphereGeometry(1, 24, 12).scale(SIZE.across, SIZE.up, SIZE.deep).translate(neck.x, neck.y, neck.z);
  const spots = stump.attributes['uv'];
  for (let i = 0; i < spots.count; i++) spots.setXY(i, uv.getX(nearest), uv.getY(nearest));
  return stump;
}
