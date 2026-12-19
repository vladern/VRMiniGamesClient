import type { Disposables } from '../../../../../../shared/aframe/disposables';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import type { ArenaLayout } from '../volley-arena-layout.types';

const SEGMENTS = 64;

/** Stands: a flat tread and a riser per tier, with a neon edge on every step. */
export function buildStands(three: Three, layout: ArenaLayout, owned: Disposables): ThreeObject {
  const group = new three.Group();
  const treadMaterial = owned.track(new three.MeshLambertMaterial({ color: 0x10142a }));
  const riserMaterial = owned.track(new three.MeshLambertMaterial({ color: 0x0a0d1c, side: three.DoubleSide }));
  const { center, arc, tiers } = layout;

  const ring = (inner: number, outer: number, y: number, material: ThreeObject): void => {
    const mesh = new three.Mesh(owned.track(new three.RingGeometry(inner, outer, SEGMENTS, 1, 0, arc)), material);
    mesh.rotation.set(-Math.PI / 2, 0, Math.PI / 2 - arc / 2);
    mesh.position.set(center.x, y, center.z);
    group.add(mesh);
  };

  tiers.forEach((tier, i) => {
    ring(tier.radius, tier.radius + tier.depth, tier.height, treadMaterial);

    const riserHeight = tier.height - (i === 0 ? 0 : tiers[i - 1].height);
    const riser = new three.Mesh(
      owned.track(new three.CylinderGeometry(tier.radius, tier.radius, riserHeight, SEGMENTS, 1, true, 0, arc)),
      riserMaterial
    );
    riser.rotation.y = Math.PI - arc / 2;
    riser.position.set(center.x, tier.height - riserHeight / 2, center.z);
    group.add(riser);

    const edge = { color: i % 2 === 0 ? 0x00f5d4 : 0xff2e97, transparent: true, opacity: 0.85 };
    ring(tier.radius, tier.radius + 0.04, tier.height + 0.005, owned.track(new three.MeshBasicMaterial(edge)));
  });
  return group;
}
