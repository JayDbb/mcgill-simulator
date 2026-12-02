/**
 * Gets the GPU ready before Play: every shader is compiled, then one frame is drawn with every
 * object forced into it, so that buffers, textures and the shadow shaders are uploaded too. Of the
 * cells of a split mesh one is enough: they share their buffers and material, and drawing them all
 * would only cost time.
 */
import type * as THREE from "three";
import { yieldToEventLoop } from "../core/slice.ts";

/** Play is not held back longer than this by a driver that never reports its shaders ready. */
export const COMPILE_TIMEOUT_MS = 20_000;

/** Makes everything but `leaveOut` drawable and returns a function that puts every flag back. */
export function showEverything(scene: THREE.Object3D, leaveOut: ReadonlySet<THREE.Object3D> = new Set()): () => void {
  const changed: { object: THREE.Object3D; visible: boolean; frustumCulled: boolean }[] = [];
  scene.traverse((object) => {
    // Lights stay as they are: another light count would mean other shaders.
    if ((object as THREE.Light).isLight) return;
    changed.push({ object, visible: object.visible, frustumCulled: object.frustumCulled });
    object.visible = !leaveOut.has(object);
    object.frustumCulled = false;
  });
  return () => {
    for (const { object, visible, frustumCulled } of changed) {
      object.visible = visible;
      object.frustumCulled = frustumCulled;
    }
  };
}

/** Vertices drawn by one forced frame. Uploading a few hundred thousand is a few milliseconds. */
export const BATCH_VERTICES = 400_000;

/** Vertices in the meshes at or under an object. An instanced mesh counts its one shape. */
function vertexCount(object: THREE.Object3D): number {
  let total = 0;
  object.traverse((child) => {
    const geometry = (child as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    total += geometry?.getAttribute("position")?.count ?? 0;
  });
  return total;
}

/**
 * The scene's own children (lights left out) in groups of about `limit` vertices, in order; a child
 * heavier than that is a group on its own. Each group is one forced frame, so that the browser gets a
 * turn between the uploads instead of one task of 200 ms with all of them.
 */
export function warmBatches(scene: THREE.Object3D, limit: number = BATCH_VERTICES): THREE.Object3D[][] {
  const batches: THREE.Object3D[][] = [];
  let weight = 0;
  for (const child of scene.children) {
    if ((child as THREE.Light).isLight) continue;
    const heavy = vertexCount(child);
    if (!batches.length || weight + heavy > limit) {
      batches.push([]);
      weight = 0;
    }
    batches.at(-1)!.push(child);
    weight += heavy;
  }
  return batches;
}

/** Makes only `shown` (and what is under it, but `leaveOut`) drawable; returns the function that puts every flag back. */
export function showOnly(scene: THREE.Object3D, shown: readonly THREE.Object3D[], leaveOut: ReadonlySet<THREE.Object3D> = new Set()): () => void {
  const inside = new Set<THREE.Object3D>();
  for (const root of shown) root.traverse((object) => void inside.add(object));
  // The scene itself and the groups above a shown object stay on.
  const above = new Set<THREE.Object3D>([scene]);
  for (const root of shown) for (let at = root.parent; at; at = at.parent) above.add(at);
  const changed: { object: THREE.Object3D; visible: boolean; frustumCulled: boolean }[] = [];
  scene.traverse((object) => {
    if ((object as THREE.Light).isLight) return;
    changed.push({ object, visible: object.visible, frustumCulled: object.frustumCulled });
    object.visible = (inside.has(object) && !leaveOut.has(object)) || above.has(object);
    object.frustumCulled = false;
  });
  return () => {
    for (const { object, visible, frustumCulled } of changed) {
      object.visible = visible;
      object.frustumCulled = frustumCulled;
    }
  };
}

/** Every texture the scene's materials use, each once. */
export function sceneTextures(scene: THREE.Object3D): THREE.Texture[] {
  const found = new Set<THREE.Texture>();
  scene.traverse((object) => {
    const material = (object as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    for (const m of Array.isArray(material) ? material : material ? [material] : []) {
      for (const value of Object.values(m)) if ((value as THREE.Texture | null)?.isTexture) found.add(value as THREE.Texture);
    }
  });
  return [...found];
}

/** One turn of texture uploads is kept under about this many milliseconds. */
export const UPLOAD_SLICE_MS = 6;

export interface WarmUp {
  scene: THREE.Object3D;
  compile(): Promise<unknown>;
  /** Draws a whole frame, shadows included. */
  draw(): void;
  /**
   * With this, the scene is forced in group by group (`warmBatches`) with a turn for the browser
   * between them, and `after` draws the real view straight after each, so that no partial frame is
   * ever shown. Without it everything is forced into one frame.
   */
  after?: () => void;
  /** Called after each group with how many are done of how many. */
  progress?: (done: number, total: number) => void;
  batchVertices?: number;
  /** Uploads one texture to the GPU now (`renderer.initTexture`). */
  initTexture?: (texture: THREE.Texture) => void;
  uploadSliceMs?: number;
  yieldNow?: () => Promise<void>;
  leaveOut?: ReadonlySet<THREE.Object3D>;
  timeoutMs?: number;
}

/**
 * Leaves the forced frame in the canvas: draw the real view in the same task as this resolves,
 * so that the forced one is never shown.
 */
export async function warmUp({
  scene, compile, draw, after, progress, leaveOut, initTexture, uploadSliceMs = UPLOAD_SLICE_MS, timeoutMs = COMPILE_TIMEOUT_MS, batchVertices = BATCH_VERTICES, yieldNow = yieldToEventLoop,
}: WarmUp): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Three compiles what is visible when it is asked to. The objects hidden now (avatar, weather and
  // campus-life layers, split cells) would otherwise compile one by one, blocking, in the forced frames.
  const restoreForCompile = showEverything(scene, leaveOut);
  let compiling: Promise<unknown>;
  try {
    compiling = compile();
  } finally {
    restoreForCompile();
  }
  await Promise.race([compiling, new Promise((resolve) => { timer = setTimeout(resolve, timeoutMs); })]);
  clearTimeout(timer);
  if (initTexture) {
    // The first frame would upload every texture inside its own task. Here each goes up alone, and
    // the browser gets a turn whenever a slice's worth of time has gone.
    let sliceStart = performance.now();
    for (const texture of sceneTextures(scene)) {
      initTexture(texture);
      if (performance.now() - sliceStart >= uploadSliceMs) {
        await yieldNow();
        sliceStart = performance.now();
      }
    }
  }
  if (after) {
    const groups = warmBatches(scene, batchVertices);
    for (const [done, batch] of groups.entries()) {
      const restoreBatch = showOnly(scene, batch, leaveOut);
      try {
        draw();
      } finally {
        restoreBatch();
      }
      after();
      progress?.(done + 1, groups.length);
      await yieldNow();
    }
    return;
  }
  const restore = showEverything(scene, leaveOut);
  try {
    draw();
  } finally {
    restore();
  }
}
