import type { Three, ThreeObject } from '../../../../../shared/aframe/three.types';

/** Lights of the reflected room: color, brightness, position and size. */
const PANELS = [
  { color: '#ffffff', power: 7, at: [0, 5, 0], size: [6, 0.1, 6] },
  { color: '#dfe8ff', power: 4, at: [0, 2.5, 5], size: [5, 2, 0.1] },
  { color: '#dfe8ff', power: 4, at: [0, 2.5, -5], size: [5, 2, 0.1] },
  { color: '#4cc9ff', power: 5, at: [-5, 1, 0], size: [0.1, 3, 4] },
  { color: '#ff6ad5', power: 4, at: [5, 1, 0], size: [0.1, 3, 4] },
] as const;

/** What the metal of the models reflects. Without it, metal surfaces look black. */
export function buildEnvironment(T: Three, webgl: ThreeObject): ThreeObject {
  const room = new T.Scene();
  const box = new T.BoxGeometry(1, 1, 1);
  const shell = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color('#4a5480'), side: T.BackSide }));
  shell.scale.setScalar(12);
  room.add(shell);
  for (const { color, power, at, size } of PANELS) {
    const panel = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power) }));
    panel.position.set(...at);
    panel.scale.set(...size);
    room.add(panel);
  }
  const generator = new T.PMREMGenerator(webgl);
  const target = generator.fromScene(room, 0.03);
  generator.dispose();
  box.dispose();
  room.traverse((node: ThreeObject) => node.material?.dispose?.());
  return target;
}
