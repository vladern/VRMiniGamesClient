import type { ReflectedRoom } from './reflections.types';
import type { Three, ThreeObject } from './three.types';

const ROOM_SIZE_M = 12;
const BLUR = 0.03;

/** A closed room with bright panels, for metal to reflect. */
export function roomOfLights(T: Three, { shell, panels }: ReflectedRoom): { scene: ThreeObject; free: () => void } {
  const scene = new T.Scene();
  const box = new T.BoxGeometry(1, 1, 1);
  const walls = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(shell), side: T.BackSide }));
  walls.scale.setScalar(ROOM_SIZE_M);
  scene.add(walls);
  for (const { color, power, at, size } of panels) {
    const panel = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power) }));
    panel.position.set(...at);
    panel.scale.set(...size);
    scene.add(panel);
  }
  const free = (): void => {
    box.dispose();
    scene.traverse((node: ThreeObject) => node.material?.dispose?.());
  };
  return { scene, free };
}

/**
 * What the metal of the models reflects, made once from a room of lights. Without it, metal looks black.
 * Free the returned render target when the scene closes; its `texture` goes in `scene.environment`.
 */
export function buildReflections(T: Three, webgl: ThreeObject, room: ReflectedRoom): ThreeObject {
  const { scene, free } = roomOfLights(T, room);
  const generator = new T.PMREMGenerator(webgl);
  const target = generator.fromScene(scene, BLUR);
  generator.dispose();
  free();
  return target;
}
