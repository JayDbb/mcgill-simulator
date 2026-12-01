import type * as THREE from "three";

/**
 * Compiles every material in `scene` for the render target bound now. Without
 * KHR_parallel_shader_compile, `compileAsync` only logs a three.js warning and blocks anyway,
 * so the plain call is used there.
 */
export function compileShaders(renderer: THREE.WebGLRenderer, scene: THREE.Object3D, camera: THREE.Camera): Promise<unknown> {
  if (renderer.extensions.has("KHR_parallel_shader_compile")) return renderer.compileAsync(scene, camera);
  renderer.compile(scene, camera);
  return Promise.resolve();
}
