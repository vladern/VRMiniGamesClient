import type { Disposables } from '../../../../../../shared/aframe/disposables';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { ARENA_STICK_COLORS } from '../volley-arena-layout.constants';
import type { ArenaLayout } from '../volley-arena-layout.types';
import { MatrixComposer } from './matrix-composer';
import { windowTexture } from './window-texture';

/** The city: instanced boxes that share the lit windows, some with a neon strip on the roof. */
export function buildSkyline(three: Three, buildings: ArenaLayout['buildings'], owned: Disposables): ThreeObject {
  const group = new three.Group();
  const matrices = new MatrixComposer(three);
  const color = new three.Color();

  const wallShape = owned.track(new three.BoxGeometry(1, 1, 1));
  wallShape.translate(0, 0.5, 0);
  const wallMaterial = owned.track(
    new three.MeshBasicMaterial({ map: owned.track(windowTexture(three)), color: 0xffffff })
  );
  const walls = new three.InstancedMesh(wallShape, wallMaterial, buildings.length);
  buildings.forEach((b, i) => {
    walls.setMatrixAt(i, matrices.compose(b.x, 0, b.z, b.rotY, [b.width, b.height, b.depth]));
    walls.setColorAt(i, color.setHSL(0.65 + (i % 5) * 0.02, 0.35, 0.55 + (i % 3) * 0.12));
  });
  group.add(walls);

  const withNeon = buildings.filter((b) => b.neon >= 0);
  if (withNeon.length === 0) return group;
  const neon = new three.InstancedMesh(
    owned.track(new three.BoxGeometry(1, 0.25, 1)),
    owned.track(new three.MeshBasicMaterial({ color: 0xffffff })),
    withNeon.length
  );
  withNeon.forEach((b, i) => {
    neon.setMatrixAt(i, matrices.compose(b.x, b.height + 0.15, b.z, b.rotY, [b.width * 1.02, 1, b.depth * 1.02]));
    neon.setColorAt(i, color.set(ARENA_STICK_COLORS[b.neon]));
  });
  group.add(neon);
  return group;
}
