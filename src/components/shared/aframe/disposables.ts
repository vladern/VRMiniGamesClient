import type { ThreeObject } from './three.types';

/** Remembers the geometries, materials and textures of an entity, to free them together. */
export class Disposables {
  private readonly items: ThreeObject[] = [];

  track<T>(item: T): T {
    this.items.push(item);
    return item;
  }

  dispose(): void {
    for (const item of this.items) item.dispose?.();
    this.items.length = 0;
  }
}
