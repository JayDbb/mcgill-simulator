/**
 * The plug-in point for visual work. A layer adds objects to the scene or restyles
 * the named base objects ("terrain", "buildings", "hemisphere", "sun"). Each layer
 * lives in its own file and is registered with one line in registry.ts.
 */
import type * as THREE from "three";
import type { QualityProfile } from "../ui/displaySettings.ts";
import type { Vec3, WorldCollision, WorldData } from "../world/types.ts";
import type { PropsFile } from "./props/schema.ts";

export interface LookContext {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  world: WorldData;
  collision: WorldCollision;
  /** Downloaded with the world pack; absent if it failed to load or is not drawn. */
  props?: PropsFile | null;
}

export interface FrameInfo {
  /** Seconds since the previous rendered frame. */
  dt: number;
  /** Seconds since the layers were created. */
  elapsed: number;
  /** The point of interest: the player's feet, or the camera target on the title screen. */
  focus: Vec3;
}

export interface Layer {
  update?(frame: FrameInfo): void;
  /**
   * At most one layer may take over drawing, such as the pixel pipeline. It calls `overlay` (the layers'
   * `overlay`s, in order) after the world and before the frame is finished, into the same target.
   */
  render?(overlay?: () => void): void;
  /**
   * Draws on top of the world with the depth cleared, such as the first-person hand. Called by the layer
   * that owns the frame, so it goes through the pixel look; it must not clear the colour.
   */
  overlay?(): void;
  /** Ground contacts as [x, z, strength, ...]; see `Look.setTreadSamples`. */
  setTreadSamples?(samples: Float32Array): void;
  /** For the layer with `render`: compiles the shaders for the targets it draws into. */
  compile?(): Promise<unknown>;
  /** For the layer with `render`: false while it is switched off, so other post effects may draw. */
  active?(): boolean;
  /** What the quality level allows: called when it changes, and once for a layer added later. */
  setQuality?(profile: QualityProfile): void;
  /** `pixelRatio` is what the quality setting asks for; a layer that overrides it restores this. */
  resize?(width: number, height: number, pixelRatio?: number): void;
}

export type LayerFactory = (context: LookContext) => Layer;

/**
 * A layer with a lot to build gives the browser turns while it works (core/slice.ts). `Look.add`
 * waits for it.
 */
export type AsyncLayerFactory = (context: LookContext) => Promise<Layer>;
