import type { BufferGeometry, InstancedMesh, Mesh, RawShaderMaterial, Texture } from 'three';
import { BUCKET } from '../../../domain/snacks/snack-sizes';
import type { SnackTray } from '../../../domain/snacks/snack-tray';
import type { Point } from '../../../domain/snacks/snacks.types';
import { THREE } from '../three';
import { SNACK_FRAGMENT, SNACK_VERTEX } from './snack-shader';
import { bucketShape, drinkShape, fillingShape, popcornShape } from './snack-shapes';

/** On top of the bucket. Those below can't be seen. */
const PIECES = 54;
/** In the hands and in the air. */
const LOOSE = 24;
const IN_HAND = 4;
/** Where the popcorn is when the bucket is full and when it is about to end, as a share of its height. */
const LEVELS = { full: 0.98, last: 0.1 };
/** How much it rises in the middle. */
const MOUND = 0.028;
/** Sunflowers spread their seeds with this angle, and it leaves no gaps. */
const SPREAD = 2.39996;

/** The popcorn and the drink, as they look. */
export class SnackScene {
  readonly group = new THREE.Group();
  private readonly shared;
  private readonly materials: RawShaderMaterial[] = [];
  private readonly bucket;
  private readonly drink;
  private readonly filling: Mesh;
  private readonly pieces: InstancedMesh;
  private readonly loose: InstancedMesh;
  private readonly spot = new THREE.Object3D();
  private shownLeft = -1;

  constructor(screenLight: Texture) {
    this.shared = { screenLight: { value: screenLight }, lamps: { value: 1 }, fade: { value: 1 } };
    this.bucket = this.thing(bucketShape());
    this.drink = this.thing(drinkShape());
    const popcorn = popcornShape();
    this.filling = new THREE.Mesh(fillingShape(), this.bucket.material);
    this.pieces = new THREE.InstancedMesh(popcorn, this.material(this.bucket.glow, { MANY: '' }), PIECES);
    this.loose = new THREE.InstancedMesh(popcorn, this.material({ value: 0 }, { MANY: '' }), LOOSE);
    this.loose.count = 0;
    this.bucket.mesh.add(this.filling, this.pieces);
    this.group.add(this.bucket.mesh, this.drink.mesh, this.loose);
    this.group.traverse((thing) => (thing.frustumCulled = false));
  }

  setLight(lamps: number, fade: number): void {
    this.shared.lamps.value = lamps;
    this.shared.fade.value = fade;
  }

  /** `near` is what a hand could take right now. */
  show({ popcorn, drink, handfuls, crumbs }: SnackTray, near: { popcorn: boolean; drink: boolean }): void {
    this.bucket.mesh.position.copy(popcorn.point as never);
    this.drink.mesh.position.copy(drink.point as never);
    this.bucket.glow.value = near.popcorn ? 0.35 : 0;
    this.drink.glow.value = near.drink ? 0.35 : 0;
    if (popcorn.left !== this.shownLeft) this.fill(popcorn.left);
    let used = 0;
    for (const point of handfuls.values()) for (let i = 0; i < IN_HAND; i++) this.putLoose(used++, point, i, 0);
    for (const [i, { point, age }] of crumbs.entries()) this.putLoose(used++, point, i, age);
    this.loose.count = Math.min(used, LOOSE);
    this.loose.instanceMatrix.needsUpdate = used > 0;
  }

  dispose(): void {
    for (const mesh of [this.bucket.mesh, this.drink.mesh, this.filling, this.pieces]) mesh.geometry.dispose();
    this.pieces.dispose();
    this.loose.dispose();
    for (const material of this.materials) material.dispose();
  }

  private thing(geometry: BufferGeometry) {
    const glow = { value: 0 };
    const material = this.material(glow);
    return { mesh: new THREE.Mesh(geometry, material), material, glow };
  }

  private material(glow: { value: number }, defines: Record<string, string> = {}): RawShaderMaterial {
    const material = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SNACK_VERTEX, fragmentShader: SNACK_FRAGMENT, defines, uniforms: { ...this.shared, glow }, side: THREE.DoubleSide });
    this.materials.push(material);
    return material;
  }

  /** Lowers the popcorn as it is eaten. */
  private fill(left: number): void {
    this.shownLeft = left;
    const { spot, pieces, filling } = this;
    const share = LEVELS.last + (LEVELS.full - LEVELS.last) * left;
    const level = share * BUCKET.height;
    const radius = BUCKET.bottom + (BUCKET.top - BUCKET.bottom) * share;
    pieces.visible = left > 0;
    filling.visible = left > 0;
    filling.scale.set(radius - 0.001, 1, radius - 0.001);
    filling.position.y = level - 0.006;
    for (let i = 0; i < PIECES; i++) {
      const out = Math.sqrt((i + 0.5) / PIECES);
      const angle = i * SPREAD;
      spot.position.set(Math.cos(angle) * out * (radius - 0.01), level + MOUND * left * (1 - out * out) + 0.004 * Math.sin(i * 7), Math.sin(angle) * out * (radius - 0.01));
      spot.rotation.set(i * 1.7, i * 2.9, i * 0.8);
      spot.scale.setScalar(1 + 0.18 * Math.sin(i * 5));
      spot.updateMatrix();
      pieces.setMatrixAt(i, spot.matrix);
    }
    pieces.instanceMatrix.needsUpdate = true;
  }

  private putLoose(index: number, { x, y, z }: Point, piece: number, age: number): void {
    if (index >= LOOSE) return;
    const { spot, loose } = this;
    const gap = age === 0 ? 0.009 : 0;
    spot.position.set(x + Math.cos(piece * 1.6) * gap, y + (piece % 2) * gap, z + Math.sin(piece * 1.6) * gap);
    spot.rotation.set(piece * 1.7 + age * 9, piece * 2.9 + age * 7, 0);
    spot.scale.setScalar(1);
    spot.updateMatrix();
    loose.setMatrixAt(index, spot.matrix);
  }
}
