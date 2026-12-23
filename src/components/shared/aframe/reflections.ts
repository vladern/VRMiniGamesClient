import type { ReflectedRoom } from './reflections.types';
import type { Three, ThreeObject } from './three.types';

const ROOM_SIZE_M = 12;
const BLUR = 0.03;

/**
 * What the metal of the models reflects, made once from a room of lights. Without it, metal looks black.
 * Free the returned render target when the scene closes; its `texture` goes in `scene.environment`.
 */
export function buildReflections(T: Three, webgl: ThreeObject, { shell, panels }: ReflectedRoom): ThreeObject {
  const room = new T.Scene();
  const box = new T.BoxGeometry(1, 1, 1);
  const walls = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(shell), side: T.BackSide }));
  walls.scale.setScalar(ROOM_SIZE_M);
  room.add(walls);
  for (const { color, power, at, size } of panels) {
    const panel = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power) }));
    panel.position.set(...at);
    panel.scale.set(...size);
    room.add(panel);
  }
  const generator = new T.PMREMGenerator(webgl);
  const target = generator.fromScene(room, BLUR);
  generator.dispose();
  box.dispose();
  room.traverse((node: ThreeObject) => node.material?.dispose?.());
  return target;
}
