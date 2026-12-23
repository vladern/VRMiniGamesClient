import type { Three, ThreeObject } from '../aframe/three.types';

/** Materials of the scenery that shine on their own: neon tubes and fronts with lit windows. */
const SHINING = ['neon', 'fronts'];
/** The far windows are dimmer and bluer than the neon of the roof. */
const FRONTS_TINT = '#c0c8ee';

/** Draws neon and lit windows without lights: brighter and cheaper on a headset. */
export function shineAtNight(T: Three, model: ThreeObject): void {
  const made = new Map<ThreeObject, ThreeObject>();
  model.traverse((node: ThreeObject) => {
    const old = node.material;
    if (!node.isMesh || !SHINING.some((name) => old.name.startsWith(name))) return;
    if (!made.has(old)) {
      made.set(old, new T.MeshBasicMaterial({ name: old.name, map: old.map, vertexColors: old.vertexColors }));
      if (old.name.startsWith('fronts')) made.get(old).color.set(FRONTS_TINT);
      old.dispose();
    }
    node.material = made.get(old);
  });
}
