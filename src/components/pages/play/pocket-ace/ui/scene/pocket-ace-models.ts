import type { Three, ThreeObject } from '../../../../../shared/aframe/three.types';
import type { EnemyKind } from '../../domain/pocket-ace.types';
import { buildEnvironment } from './pocket-ace-environment';
import { MODEL_SPECS } from './pocket-ace-models.constants';
import type { ModelKind } from './pocket-ace-models.types';

const TEXTURES = ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap'] as const;

/** Loads the .glb models. Until one is ready, or if it fails, the game draws its simple mesh instead. */
export class PocketAceModels {
  private readonly ready = new Map<ModelKind | EnemyKind, ThreeObject>();
  private readonly environment: ThreeObject;
  private isDisposed = false;

  constructor(
    private readonly T: Three,
    private readonly webgl: ThreeObject
  ) {
    this.environment = buildEnvironment(T, webgl);
    const loader = new T.GLTFLoader();
    for (const kind of Object.keys(MODEL_SPECS) as ModelKind[]) {
      loader.load(
        MODEL_SPECS[kind].url,
        (file: ThreeObject) => this.keep(kind, file.scene),
        undefined,
        (error: unknown) => console.warn(`Pocket Ace: could not load the ${kind} model`, error)
      );
    }
  }

  /** What metal reflects in the dome. */
  get reflections(): ThreeObject {
    return this.environment.texture;
  }

  /** The loaded model, shared by every copy; null until it is ready. */
  get(kind: ModelKind): ThreeObject | null {
    return this.ready.get(kind) ?? null;
  }

  /** A copy of an enemy with its own material, so it can flash alone. Geometry and textures are shared. */
  enemy(kind: EnemyKind): ThreeObject | null {
    const model = this.ready.get(kind);
    if (!model) return null;
    const copy = model.clone(true);
    let material: ThreeObject = null;
    copy.traverse((node: ThreeObject) => {
      if (!node.isMesh) return;
      // All the parts of a model use the same material.
      material ??= node.material.clone();
      node.material = material;
    });
    copy.userData['material'] = material;
    copy.userData['isModel'] = true;
    return copy;
  }

  dispose(): void {
    this.isDisposed = true;
    for (const model of this.ready.values()) this.free(model);
    this.ready.clear();
    this.environment.dispose();
  }

  private keep(kind: ModelKind, model: ThreeObject): void {
    if (this.isDisposed) {
      this.free(model);
      return;
    }
    const { sizeM, pivot } = MODEL_SPECS[kind];
    model.traverse((node: ThreeObject) => {
      if (!node.isMesh) return;
      node.material.envMap = this.environment.texture;
      // Sent to the GPU now, so the first ship of each kind doesn't make the game stutter.
      for (const key of TEXTURES) if (node.material[key]) this.webgl.initTexture(node.material[key]);
    });
    model.scale.setScalar(sizeM);
    model.position.set(-pivot.x * sizeM, -pivot.y * sizeM, -pivot.z * sizeM);
    const holder = new this.T.Group();
    holder.add(model);
    this.ready.set(kind, holder);
  }

  private free(model: ThreeObject): void {
    model.traverse((node: ThreeObject) => {
      if (!node.isMesh) return;
      node.geometry.dispose();
      for (const key of TEXTURES) node.material[key]?.dispose();
      node.material.dispose();
    });
  }
}
