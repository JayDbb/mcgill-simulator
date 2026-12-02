/** Creates the registered layers and drives them each frame. `?look=gray` shows the plain base scene. */
import { compileShaders } from "./compile.ts";
import type { AsyncLayerFactory, FrameInfo, Layer, LayerFactory, LookContext } from "./layer.ts";
import type { QualityProfile } from "../ui/displaySettings.ts";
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
  /** Tells every layer, now and as they are added, what the quality level allows. */
  setQuality(profile: QualityProfile): void;
  /**
   * Creates one more layer, so that loading can yield between layers. A factory that builds in
   * slices makes this return a promise to wait for; a plain one is added before it returns.
   */
  add(factory: LayerFactory | AsyncLayerFactory): void | Promise<void>;
  /** Compiles the scene's shaders ahead of drawing, for whatever target the frame is drawn into. */
  compile(): Promise<unknown>;
}

export function createLook(context: LookContext, factories: readonly (LayerFactory | AsyncLayerFactory)[] = LAYERS): Look {
  const layers: Layer[] = [];
  const drawers: Layer[] = [];
  const overlays: Layer[] = [];
  // One closure, made once: the frame passes it to the drawer without allocating.
  const drawOverlays = (): void => {
    for (const layer of overlays) layer.overlay!();
  };
  let size: [number, number, number | undefined] | null = null;
  let quality: QualityProfile | null = null;
  const register = (layer: Layer): void => {
    if (layer.render && drawers.push(layer) > 1) throw new Error("Only one layer may take over drawing");
    layers.push(layer);
    if (layer.overlay) overlays.push(layer);
    if (quality) layer.setQuality?.(quality);
    if (size) layer.resize?.(...size);
  };
  const add = (factory: LayerFactory | AsyncLayerFactory): void | Promise<void> => {
    const name = `layer:${factory.name || "anonymous"}`;
    performance.mark(`${name}:start`);
    const done = (layer: Layer): void => {
      register(layer);
      performance.mark(`${name}:end`);
      performance.measure(name, `${name}:start`, `${name}:end`);
    };
    const made = factory(context);
    if (made instanceof Promise) return made.then(done);
    done(made);
  };
  for (const factory of factories) {
    if (add(factory)) throw new Error("A layer that builds in slices must be added with look.add, after loading starts");
  }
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
      if (drawer) drawer.render!(drawOverlays);
      else {
        context.renderer.render(context.scene, context.camera);
        drawOverlays();
      }
    },
    ownsFrame() {
      return drawers[0]?.active?.() ?? drawers.length > 0;
    },
    setTreadSamples(samples) {
      for (const layer of layers) layer.setTreadSamples?.(samples);
    },
    setQuality(profile) {
      quality = profile;
      for (const layer of layers) layer.setQuality?.(profile);
    },
    resize(width, height, pixelRatio) {
      size = [width, height, pixelRatio];
      for (const layer of layers) layer.resize?.(width, height, pixelRatio);
    },
  };
}
