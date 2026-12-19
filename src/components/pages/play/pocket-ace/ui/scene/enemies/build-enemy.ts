import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import type { EnemyKind } from '../../../domain/pocket-ace.types';
import { ENEMY_COLOR } from '../pocket-ace-palette.constants';
import { buildPrism, buildReactor } from './build-bosses';
import { addPart, enemyPaint } from './enemy-parts';
import type { EnemyBuilder, EnemyPaint } from './enemy-parts.types';

const HALF = Math.PI / 2;

/** One enemy built in code, for the kinds without a model or while it loads. Nose along +Z, as `lookAt` expects. */
export function buildEnemy(T: Three, kind: EnemyKind, reflections: ThreeObject = null): ThreeObject {
  const group = new T.Group();
  const paint = enemyPaint(T, ENEMY_COLOR[kind], reflections);
  group.userData['material'] = paint.glow;
  BUILDERS[kind](T, group, paint);
  return group;
}

const BUILDERS: Record<EnemyKind, EnemyBuilder> = {
  spark: (T, group, { glow }) => addPart(T, group, new T.ConeGeometry(0.04, 0.12, 3), glow, [0, 0, 0], [HALF, 0, 0]),
  bloom: (T, group, { glow }) => addPart(T, group, new T.IcosahedronGeometry(0.13, 0), glow),
  fan: (T, group, { glow }) =>
    addPart(T, group, new T.CylinderGeometry(0.16, 0.16, 0.06, 7, 1, false, 0, Math.PI), glow, [0, 0, 0], [HALF, 0, 0]),
  hive: (T, group, { glow }) => {
    addPart(T, group, new T.IcosahedronGeometry(0.26, 0), glow);
    addPart(T, group, new T.TorusGeometry(0.45, 0.06, 5, 10), glow);
  },
  scissor: buildScissor,
  sower: buildSower,
  warden: buildWarden,
  mine: buildMine,
  pod: buildPod,
  plate: buildPlate,
  prism: buildPrism,
  reactor: buildReactor,
};

/** A long blade with an emitter at each end, where its lasers come out. */
function buildScissor(T: Three, group: ThreeObject, { glow, hull }: EnemyPaint): void {
  addPart(T, group, new T.OctahedronGeometry(0.075, 0), glow);
  addPart(T, group, new T.TorusGeometry(0.095, 0.014, 6, 16), hull);
  for (const side of [-1, 1]) {
    addPart(T, group, new T.CylinderGeometry(0.014, 0.04, 0.13, 4), hull, [side * 0.12, 0, 0], [0, 0, -side * HALF]);
    addPart(T, group, new T.ConeGeometry(0.02, 0.05, 4), glow, [side * 0.2, 0, 0], [0, 0, -side * HALF]);
    addPart(T, group, new T.BoxGeometry(0.1, 0.006, 0.05), hull, [side * 0.1, 0.035, -0.02], [0.5, 0, side * 0.25]);
    addPart(T, group, new T.BoxGeometry(0.1, 0.006, 0.05), hull, [side * 0.1, -0.035, -0.02], [-0.5, 0, -side * 0.25]);
  }
}

/** A freighter with its mines hanging below. */
function buildSower(T: Three, group: ThreeObject, { glow, hull }: EnemyPaint): void {
  addPart(T, group, new T.CylinderGeometry(0.05, 0.075, 0.3, 6), hull, [0, 0.02, 0], [HALF, 0, 0]);
  addPart(T, group, new T.ConeGeometry(0.05, 0.08, 6), hull, [0, 0.02, 0.19], [HALF, 0, 0]);
  for (const z of [-0.09, 0, 0.09]) addPart(T, group, new T.OctahedronGeometry(0.032, 0), glow, [0, -0.07, z]);
  for (const side of [-1, 1]) {
    addPart(T, group, new T.BoxGeometry(0.09, 0.012, 0.12), hull, [side * 0.1, 0.02, -0.06], [0, side * 0.4, side * 0.2]);
    addPart(T, group, new T.CylinderGeometry(0.018, 0.026, 0.1, 6), glow, [side * 0.15, 0.03, -0.1], [HALF, 0, 0]);
  }
}

/** A heavy round hull between two armored jaws. */
function buildWarden(T: Three, group: ThreeObject, { glow, hull }: EnemyPaint): void {
  addPart(T, group, new T.DodecahedronGeometry(0.11, 0), hull, [0, 0, -0.03]);
  addPart(T, group, new T.SphereGeometry(0.055, 12, 8), glow, [0, 0, 0.07]);
  for (const side of [-1, 1]) {
    addPart(T, group, new T.CylinderGeometry(0.19, 0.19, 0.07, 8, 1, false, -0.7, 1.4), hull, [0, side * 0.02, -0.02], [0, 0, side * HALF]);
    addPart(T, group, new T.CylinderGeometry(0.022, 0.03, 0.14, 6), glow, [side * 0.13, 0, 0.05], [HALF, 0, 0]);
  }
}

function buildMine(T: Three, group: ThreeObject, { glow, hull }: EnemyPaint): void {
  addPart(T, group, new T.IcosahedronGeometry(0.03, 0), glow);
  for (const turn of [0, HALF]) addPart(T, group, new T.CylinderGeometry(0.004, 0.004, 0.1, 4), hull, [0, 0, 0], [turn, 0, HALF]);
  addPart(T, group, new T.CylinderGeometry(0.004, 0.004, 0.1, 4), hull);
}

/** Cocoon where the sparks of the Hive are born. */
function buildPod(T: Three, group: ThreeObject, { glow, hull }: EnemyPaint): void {
  addPart(T, group, new T.SphereGeometry(0.07, 10, 8), glow);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    addPart(T, group, new T.CapsuleGeometry(0.02, 0.12, 2, 6), hull, [Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0], [HALF, 0, 0]);
  }
}

/** Slab of armor of the Reactor. */
function buildPlate(T: Three, group: ThreeObject, { glow, hull }: EnemyPaint): void {
  addPart(T, group, new T.CylinderGeometry(0.17, 0.14, 0.04, 6), hull, [0, 0, 0], [HALF, 0, 0]);
  addPart(T, group, new T.TorusGeometry(0.11, 0.008, 4, 6), glow, [0, 0, 0.026]);
  addPart(T, group, new T.OctahedronGeometry(0.03, 0), glow, [0, 0, 0.03]);
}
