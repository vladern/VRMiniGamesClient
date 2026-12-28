import type { ThreeObject } from './three.types';
import { getThree } from './three-global';

/** Loads each .glb once and hands out copies that share its geometry and textures, so nothing is parsed mid-game. */
export class ModelLibrary {
  private readonly models = new Map<string, ThreeObject>();
  private readonly requested = new Set<string>();
  private readonly downloads = new Map<string, Promise<ArrayBuffer>>();
  /** Unpacks the files that scripts/models/lighten.mjs has made lighter. It has its own bundle, out of the pages without 3D. */
  private readonly decoder = import('meshoptimizer/decoder');
  private isDisposed = false;

  /** Starts to download at once, even while A-Frame itself is still on its way. */
  preload(urls: readonly string[]): void {
    for (const url of urls) void this.request(url);
  }

  /** One after another, the first ones as soon as possible: they don't share the network with what comes later. */
  async preloadInTurn(urls: readonly string[]): Promise<void> {
    for (const url of urls) if (!this.isDisposed) await this.request(url);
  }

  /** A copy with its own material, so it can flash alone; null until the file is ready. */
  copy(url: string): ThreeObject | null {
    const model = this.models.get(url);
    if (!model) {
      void this.request(url);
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

  private async request(url: string): Promise<void> {
    const three = getThree();
    if (this.requested.has(url)) return;
    const download = this.downloads.get(url) ?? this.download(url);
    this.downloads.set(url, download);
    if (!three) return;
    this.requested.add(url);
    try {
      const loader: ThreeObject = new three.GLTFLoader();
      loader.setMeshoptDecoder((await this.decoder).MeshoptDecoder);
      const file: ThreeObject = await loader.parseAsync(await download, '');
      this.downloads.delete(url);
      if (this.isDisposed) this.free(file.scene);
      else this.models.set(url, file.scene);
    } catch (error) {
      console.warn(`Could not load the model ${url}`, error);
    }
  }

  private async download(url: string): Promise<ArrayBuffer> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.arrayBuffer();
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
