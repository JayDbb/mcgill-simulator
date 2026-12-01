/** Creates the registered layers and drives them each frame. `?look=gray` shows the plain base scene. */
import type { FrameInfo, Layer, LayerFactory, LookContext } from "./layer.ts";
import { LAYERS } from "./registry.ts";

export interface Look {
  update(dt: number, focus: FrameInfo["focus"]): void;
  render(): void;
  resize(width: number, height: number): void;
}

export function createLook(context: LookContext, factories: readonly LayerFactory[] = LAYERS): Look {
  const layers: Layer[] = factories.map((create) => create(context));
  const drawers = layers.filter((layer) => layer.render);
  if (drawers.length > 1) throw new Error("Only one layer may take over drawing");
  let elapsed = 0;
  return {
    update(dt, focus) {
      elapsed += dt;
      for (const layer of layers) layer.update?.({ dt, elapsed, focus });
    },
    render() {
      const drawer = drawers[0];
      if (drawer) drawer.render!();
      else context.renderer.render(context.scene, context.camera);
    },
    resize(width, height) {
      for (const layer of layers) layer.resize?.(width, height);
    },
  };
}
