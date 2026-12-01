/** Creates the registered layers and drives them each frame. `?look=gray` shows the plain base scene. */
import type { FrameInfo, Layer, LayerFactory, LookContext } from "./layer.ts";
import { LAYERS } from "./registry.ts";

export interface Look {
  update(dt: number, focus: FrameInfo["focus"]): void;
  render(): void;
  /** True while a layer draws the frame itself, so no other post stack may replace `render`. */
  ownsFrame(): boolean;
  resize(width: number, height: number, pixelRatio?: number): void;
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
    ownsFrame() {
      return drawers[0]?.active?.() ?? drawers.length > 0;
    },
    resize(width, height, pixelRatio) {
      for (const layer of layers) layer.resize?.(width, height, pixelRatio);
    },
  };
}
