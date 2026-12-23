import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { ModelLibrary } from '../../../../../../shared/aframe/model-library';
import { SceneryCoat } from '../../../../../../shared/scenery/scenery-coat';
import { follow } from '../easing';
import { DOME_ROOM } from '../pocket-ace-environment';

const HALL = '/models/pocket-ace/hall.glb';
/** Dark enough to never compete with the bullets. */
const METAL_LIGHT = 0.4;
const METAL_SHINE = 0.3;
const NEON_LIGHT = 0.2;
const NEON_BEAT = 0.22;

/** The hall outside the glass: ribs, catwalks and arcade machines. Its neon goes with the bass. */
export class DomeHall {
  readonly group: ThreeObject;
  private readonly library = new ModelLibrary();
  private readonly coat = new SceneryCoat();
  private neon: ThreeObject = null;
  private isPlaced = false;
  private light = NEON_LIGHT;

  constructor(
    private readonly T: Three,
    webgl: ThreeObject
  ) {
    this.group = new T.Group();
    this.coat.reflect(T, webgl, DOME_ROOM, METAL_SHINE);
    this.library.preload([HALL]);
  }

  draw(bass: number, dt: number): void {
    if (!this.isPlaced) this.place();
    this.light += (NEON_LIGHT + bass * NEON_BEAT - this.light) * follow(12, dt);
    this.neon?.color.setScalar(this.light);
  }

  dispose(): void {
    this.library.dispose();
    this.coat.dispose();
  }

  private place(): void {
    const model = this.library.copy(HALL);
    if (!model) return;
    this.isPlaced = true;
    this.coat.wear(this.T, model, true);
    model.traverse((node: ThreeObject) => {
      if (!node.isMesh) return;
      if (node.material.name.startsWith('neon')) this.neon = node.material;
      else node.material.color.setScalar(METAL_LIGHT);
    });
    this.group.add(model);
  }
}
