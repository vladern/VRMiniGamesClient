import type { AframeApi, MaterialComponent, MaterialComponentContext } from './tetris-aframe.types';

/** Registers a material component once. It paints when its data changes and when its model loads. */
export function registerMaterialComponent<Data>(aframe: AframeApi, definition: MaterialComponent<Data>): void {
  const three = aframe.THREE;
  if (!three || aframe.components[definition.name]) return;
  aframe.registerComponent(definition.name, {
    schema: definition.schema,
    init(this: MaterialComponentContext<Data>) {
      this.repaint = () =>
        this.el.getObject3D('mesh')?.traverse((node) => {
          if (node.isMesh) definition.paint(node, this.data, three);
        });
      this.el.addEventListener('model-loaded', this.repaint);
    },
    update(this: MaterialComponentContext<Data>) {
      this.repaint();
    },
    remove(this: MaterialComponentContext<Data>) {
      this.el.removeEventListener('model-loaded', this.repaint);
    },
  });
}
