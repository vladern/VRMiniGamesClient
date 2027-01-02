import type { Bone, BufferGeometry, IUniform, Matrix4, Object3D, RawShaderMaterial, Texture } from 'three';

/** Where something is worn, from the eyes, and how big it is there. */
export interface HatFit {
  y: number;
  z: number;
  size: number;
}

/** What the model of somebody doesn't say. Metres from the eyes, which look to -z. */
export interface PersonLook {
  url: string;
  handUrl: string;
  /** How much lower than the eyes of the viewer theirs are, to be well seated. */
  drop: number;
  /** From the eyes to where the head turns on the body. */
  neck: { x: number; y: number; z: number };
  /** Where who is them sees their own collar, from the eyes, if the usual place is not enough. */
  collar?: { y: number; z: number };
  /** For what sits on the head, for headphones, and for the helmet of an astronaut. */
  hats: { top: HatFit; ears: HatFit; whole: HatFit };
  /** How much the yellow of their eyes shines in the dark. */
  shining: number;
}

export interface PersonModel {
  head: BufferGeometry;
  body: BufferGeometry;
  picture: Texture;
}

/** The left hand, from the wrist: the fingers look to -z and its back up. */
export interface HandModel {
  hand: BufferGeometry;
  picture: Texture;
  /** All the other bones hang from it. */
  palm: Bone;
  /** The bones in the order of the skin, and the way back from where each one rests. */
  backs: readonly { name: string; back: Matrix4 }[];
}

export interface MovingPaint {
  material: RawShaderMaterial;
  /** From 0 to 1. */
  moves: IUniform<number>;
}

/** The loader of .glb files that comes with A-Frame. */
export interface ModelLoader {
  loadAsync(url: string): Promise<{ scene: Object3D }>;
}
