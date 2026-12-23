import type { ThreeObject } from './three.types';
import { getThree } from './three-global';

/** Loads each .glb once and hands out copies that share its geometry and textures, so nothing is parsed mid-game. */
export class ModelLibrary {
  private readonly models = new Map<string, ThreeObject>();
  private readonly requested = new Set<string>();
  private isDisposed = false;

  preload(urls: readonly string[]): void {
    for (const url of urls) this.request(url);
  }

  /** A copy with its own material, so it can flash alone; null until the file is ready. */
  copy(url: string): ThreeObject | null {
    const model = this.models.get(url);
    if (!model) {
      this.request(url);
      return null;
    }
    const copy = model.clone(true);
    const own = new Map<ThreeObject, ThreeObject>();
    copy.traverse((node: ThreeObject) => {
      if (!node.isMesh) return;
      if (!own.has(node.material)) own.set(node.material, node.material.clone());
      node.material = own.get(node.material);
    });
    copy.userData['materials'] = [...own.values()];
    return copy;
  }

  dispose(): void {
    this.isDisposed = true;
    for (const model of this.models.values()) this.free(model);
    this.models.clear();
  }

  private request(url: string): void {
    const three = getThree();
    if (!three || this.requested.has(url)) return;
    this.requested.add(url);
    new three.GLTFLoader().load(
      url,
      (file: ThreeObject) => (this.isDisposed ? this.free(file.scene) : this.models.set(url, file.scene)),
      undefined,
      (error: unknown) => console.warn(`Could not load the model ${url}`, error)
    );
  }

  private free(model: ThreeObject): void {
    model.traverse((node: ThreeObject) => {
      if (!node.isMesh) return;
      node.geometry.dispose();
      for (const value of Object.values<ThreeObject>(node.material)) if (value?.isTexture) value.dispose();
      node.material.dispose();
    });
  }
}
