/** Creates the registered layers and drives them each frame. `?look=gray` shows the plain base scene. */
import { compileShaders } from "./compile.ts";
import type { FrameInfo, Layer, LayerFactory, LookContext } from "./layer.ts";
import { LAYERS } from "./registry.ts";

export interface Look {
  update(dt: number, focus: FrameInfo["focus"]): void;
  render(): void;
  /** True while a layer draws the frame itself, so no other post stack may replace `render`. */
  ownsFrame(): boolean;
  /**
   * Ground contacts for this frame as [x, z, strength, ...] in local metres, strength 0..1, as
   * `grassTreadUniform` in player/tread.ts packs them. Zero-strength entries are ignored. Call it
   * before `update`. Layers copy what they keep, so the array may be reused.
   */
  setTreadSamples(samples: Float32Array): void;
  resize(width: number, height: number, pixelRatio?: number): void;
  /** Creates one more layer, so that loading can yield between layers. */
  add(factory: LayerFactory): void;
  /** Compiles the scene's shaders ahead of drawing, for whatever target the frame is drawn into. */
  compile(): Promise<unknown>;
}

export function createLook(context: LookContext, factories: readonly LayerFactory[] = LAYERS): Look {
  const layers: Layer[] = [];
  const drawers: Layer[] = [];
  let size: [number, number, number | undefined] | null = null;
  const add = (factory: LayerFactory): void => {
    const layer = factory(context);
    if (layer.render && drawers.push(layer) > 1) throw new Error("Only one layer may take over drawing");
    layers.push(layer);
    if (size) layer.resize?.(...size);
  };
  factories.forEach(add);
  let elapsed = 0;
  return {
    add,
    compile() {
      return drawers[0]?.compile?.() ?? compileShaders(context.renderer, context.scene, context.camera);
    },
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
    setTreadSamples(samples) {
      for (const layer of layers) layer.setTreadSamples?.(samples);
    },
    resize(width, height, pixelRatio) {
      size = [width, height, pixelRatio];
      for (const layer of layers) layer.resize?.(width, height, pixelRatio);
    },
  };
}
