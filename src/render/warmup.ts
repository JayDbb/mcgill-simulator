/**
 * Gets the GPU ready before Play: every shader is compiled, then one frame is drawn with every
 * object forced into it, so that buffers, textures and the shadow shaders are uploaded too. Of the
 * cells of a split mesh one is enough: they share their buffers and material, and drawing them all
 * would only cost time.
 */
import type * as THREE from "three";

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

export interface WarmUp {
  scene: THREE.Object3D;
  compile(): Promise<unknown>;
  /** Draws a whole frame, shadows included. */
  draw(): void;
  leaveOut?: ReadonlySet<THREE.Object3D>;
  timeoutMs?: number;
}

/**
 * Leaves the forced frame in the canvas: draw the real view in the same task as this resolves,
 * so that the forced one is never shown.
 */
export async function warmUp({ scene, compile, draw, leaveOut, timeoutMs = COMPILE_TIMEOUT_MS }: WarmUp): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([compile(), new Promise((resolve) => { timer = setTimeout(resolve, timeoutMs); })]);
  clearTimeout(timer);
  const restore = showEverything(scene, leaveOut);
  try {
    draw();
  } finally {
    restore();
  }
}
